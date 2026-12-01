# Adds slide transitions + entrance animations to pitch/MizanAI_Pitch_Deck.pptx using PowerPoint itself.
# Shapes named  aNN_<effect>_<id>  (set by build-pptx.cjs) are grouped per NN and animated in NN order,
# each starting automatically after the previous one.
#   powershell -File pitch/animate-pptx.ps1
param([string]$Deck = (Join-Path $PSScriptRoot 'MizanAI_Pitch_Deck.pptx'))

$EFFECT_IDS = @{ fade = 10; fly = 2; wipe = 22; zoom = 23 }   # msoAnimEffect*
$AFTER_PREVIOUS = 3                                       # msoAnimTriggerAfterPrevious
$FADE_SMOOTHLY = 3849                                     # ppEffectFadeSmoothly
$TABLE_ORDER = @{ 3 = 9 }                                 # slide -> order for the table on that slide

$pp = New-Object -ComObject PowerPoint.Application
$pres = $pp.Presentations.Open((Resolve-Path $Deck).Path, 0, 0, 0)
foreach ($slide in $pres.Slides) {
  $t = $slide.SlideShowTransition
  $t.EntryEffect = $FADE_SMOOTHLY
  $t.Duration = 0.8

  # which orders exist on this slide (and their effect)
  $orders = @{}
  foreach ($sh in @($slide.Shapes)) {
    if ($sh.Name -match '^a(\d\d)_(\w+?)_\d+$') { $orders[[int]$Matches[1]] = $Matches[2] }
  }
  if ($TABLE_ORDER.ContainsKey($slide.SlideIndex)) { $orders[$TABLE_ORDER[$slide.SlideIndex]] = 'table' }
  foreach ($o in ($orders.Keys | Sort-Object)) {
    $effect = $orders[$o]
    # re-scan each time: grouping changes shape indices
    $idx = New-Object System.Collections.ArrayList
    for ($i = 1; $i -le $slide.Shapes.Count; $i++) {
      $sh = $slide.Shapes.Item($i)
      if ($effect -eq 'table') { if ($sh.HasTable) { [void]$idx.Add($i) } }
      elseif ($sh.Name -match ('^a{0:D2}_' -f $o)) { [void]$idx.Add($i) }
    }
    if ($idx.Count -eq 0) { continue }
    if ($idx.Count -gt 1) { $target = $slide.Shapes.Range([int[]]$idx.ToArray()).Group(); $target.Name = "anim_group_$o" }
    else { $target = $slide.Shapes.Item([int]$idx[0]) }
    if ($effect -eq 'table') { $effect = 'fade' }
    $eff = $slide.TimeLine.MainSequence.AddEffect($target, [int]$EFFECT_IDS[$effect], 0, $AFTER_PREVIOUS)
    $eff.Timing.Duration = $(if ($effect -eq 'zoom') { 0.45 } else { 0.55 })
    $eff.Timing.TriggerDelayTime = 0.05
  }
  Write-Output ("slide {0}: {1} animation steps" -f $slide.SlideIndex, $slide.TimeLine.MainSequence.Count)
}
$pres.Save(); $pres.Close(); $pp.Quit()
