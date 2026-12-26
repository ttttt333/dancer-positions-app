import { lazy, Suspense, useState, type CSSProperties, type Dispatch, type SetStateAction } from "react";
import { useSafeElementRef } from "./useSafeElementRef";
import { Link } from "react-router-dom";
import { ChoreoCoreLogo } from "../../components/ChoreoGridLogo";
import { StageBoard } from "../../components/StageBoard";
import { DancerPathEditor } from "../../components/DancerPathEditor";
import { RosterTimelineStrip } from "../../components/RosterTimelineStrip";
import { NeonIconPanel } from "../../components/NeonIconPanel";
import { AiSuggestDialog } from "../../components/AiSuggestDialog";
import { EditorStageWorkbench, WorkbenchCuePager } from "../../components/EditorStageWorkbench";
import { StageShapePicker } from "../../components/StageShapePicker";
import { SetPiecePickerModal } from "../../components/SetPiecePickerModal";
import { EditorSideSheet } from "../../components/EditorSideSheet";
import { FloorTextSideSheetContent } from "../../components/FloorTextSideSheetContent";
import { LightingPlanMode } from "../../components/LightingPlanMode";
import { ShareLinksSheetContent } from "../../components/ShareLinksSheetContent";
import { ViewerModeSheetContent } from "../../components/ViewerModeSheetContent";
import { ChoreoViewerBottomBar } from "../../components/ChoreoViewerBottomBar";
import { ChoreoViewerControlBars } from "../../components/ChoreoViewerControlBars";
import { ChoreoViewerMemberSheet } from "../../components/ChoreoViewerMemberSheet";
import { ChoreoViewerViralCta } from "../../components/ChoreoViewerViralCta";
import { VideoExportSheet } from "../../components/VideoExportSheet";
import { useVideoExportUiStore } from "../../store/videoExportUiStore";
import { playbackEngine } from "../../core/playbackEngine";
import { withDancerLabelPosition } from "../../lib/withDancerLabelPosition";
import { btnAccent, btnSecondary } from "../../components/stageButtonStyles";
import { panelCard, shell } from "../../theme/choreoShell";
import { modDancerColorIndex, DANCER_COLOR_PALETTE_HEX } from "../../lib/dancerColorPalette";
import {
  MEMBER_ROSTER_GRADE_OPTIONS,
  countProjectRosterMembers,
  memberRosterHeightSelectOptions,
  memberRosterSelectOptions,
  memberRosterSkillOptions,
  patchMemberRosterDancerInProject,
  reorderFormationDancersInProject,
  resolveMemberRosterFields,
  sortFormationDancersInProject,
  type MemberRosterSortKey,
} from "../../lib/memberRosterSheetFields";
import {
  moveOtherMembersToWings,
  removeMembersFromStage,
  shouldConfirmMemberDeleteScope,
  type MemberDeleteScope,
} from "../../lib/removeMemberFromStage";
import { MemberDeleteScopeDialog } from "../../components/MemberDeleteScopeDialog";
import { sortCuesByStart, MIN_CUE_DURATION_SEC, DEFAULT_CUE_SPAN_WITH_AUDIO_SEC } from "../../core/timelineController";
import { pickCueAfterDelete } from "../../lib/cueSelectionAfterDelete";
import { dancersForLayoutPreset, transferDancerIdentitiesByOrder } from "../../lib/formationLayouts";
import { formatMmSsFloor } from "../../lib/timeFormat";
import { dancerMarkerDiameterAfterRosterImport } from "../../lib/projectDefaults";
import { getViewRosterEntries } from "../../lib/viewRoster";
import {
  deleteStagePreset,
  listStagePresets,
  saveStagePreset,
} from "../../lib/stagePresets";
import { stripFormationStageSnapshots } from "../../lib/savedSpotStageSnapshot";
import {
  createEmptySleeveDraft,
  ensureCenterMarksWhenVisible,
  mmToMeterCmDraft,
  parseMeterCmDraftToMm,
  stagePresetPayloadFromAreaDraft,
  type StageAreaSettingsDraft,
} from "./stageAreaSettingsDraft";
import {
  createDefaultCenterMark,
  nextCenterMarkOffset,
} from "../../lib/stageCenterMarks";
import {
  StageAreaDimensionRows,
  StageAreaGridSpacingControls,
  StageAreaGridVisibilityToggles,
  StageAreaPresetBlock,
  StageAreaSettingsSheet,
  STAGE_AREA_SHEET_SECTION,
} from "./stageAreaSettingsUi";
import {
  DEFAULT_ROSTER_CONFIRM_PRESET,
  EDITOR_GRID_GAP_PX,
  STAGE_RESIZER_PX,
  TOP_DOCK_HEIGHT_PX,
  TOP_DOCK_ROW_MIN_PX,
} from "./editorConstants";
import type { EditorLayoutProps } from "./editorLayoutProps";
import type { ChoreographyProjectJson } from "../../types/choreography";

const Stage3DView = lazy(() =>
  import("../../components/Stage3DView").then((m) => ({ default: m.Stage3DView }))
);


export function EditorStageRowOverlays(props: EditorLayoutProps) {
  const [memberDeletePending, setMemberDeletePending] = useState<{
    formationId: string;
    cueId: string | null;
    dancerIds: string[];
    label: string;
  } | null>(null);
  const [rosterDragFrom, setRosterDragFrom] = useState<number | null>(null);
  const [rosterDragOver, setRosterDragOver] = useState<number | null>(null);
  const [rosterCheckedIds, setRosterCheckedIds] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [rosterSort, setRosterSort] = useState<{
    key: MemberRosterSortKey;
    dir: "asc" | "desc";
  } | null>(null);

  const videoExportOpen = useVideoExportUiStore((s) => s.open);
  const closeVideoExport = useVideoExportUiStore((s) => s.closeSheet);
  const activeFormationId = props.activeFormationId as never;
  const addCueDialogEl = props.addCueDialogEl as never;
  const photoParseDialogEl = props.photoParseDialogEl as never;
  const addDancerFromStageToolbar = props.addDancerFromStageToolbar as never;
  const aiSuggestOpen = props.aiSuggestOpen as never;
  const applyStageAreaSettingsDraft = props.applyStageAreaSettingsDraft as never;
  const closeStageAreaSettings = props.closeStageAreaSettings as (
    mode?: "apply" | "discard" | "cancel"
  ) => void;
  const beginGestureHistory = props.beginGestureHistory as never;
  const browseFloorMarkup = props.browseFloorMarkup as never;
  const browseFormationDancers = props.browseFormationDancers as never;
  const browseSetPieces = props.browseSetPieces as never;
  const cancelGestureHistory = props.cancelGestureHistory as never;
  const choreoMemberSheetOpen = props.choreoMemberSheetOpen as never;
  const choreoPublicView = props.choreoPublicView as never;
  const choreoStudentPick = props.choreoStudentPick as never;
  const choreoToolbarSharedProps = props.choreoToolbarSharedProps as never;
  const cloudSaveDialogOpen = props.cloudSaveDialogOpen as never;
  const collabActive = props.collabActive as never;
  const color = props.color as never;
  const commitFloorTextPlace = props.commitFloorTextPlace as never;
  const commitStageGridCmInput = props.commitStageGridCmInput as never;
  const confirmAddSetPiece = props.confirmAddSetPiece as never;
  const crew = props.crew as never;
  const cue = props.cue as never;
  const cueById = props.cueById as never;
  const cueListModalOpen = props.cueListModalOpen as never;
  const cuesSortedForStageJump = props.cuesSortedForStageJump as never;
  const currentTime = props.currentTime as never;
  const d = props.d as never;
  const dancersFor3d = props.dancersFor3d as never;
  const defaultName = props.defaultName as never;
  const duration = props.duration as never;
  const dynamicContainerStyle = props.dynamicContainerStyle as never;
  const dynamicStageShellStyle = props.dynamicStageShellStyle as never;
  const dynamicToolsAsideStyle = props.dynamicToolsAsideStyle as never;
  const editTargetId = props.editTargetId as never;
  const editorMobileLandscape = props.editorMobileLandscape as never;
  const editorPaneGridTemplateColumns = props.editorPaneGridTemplateColumns as never;
  const editorPaneGridTemplateRows = props.editorPaneGridTemplateRows as never;
  const editorPaneRef = props.editorPaneRef as never;
  const editorSurfaceEl = props.editorSurfaceEl as never;
  const editorViewerSheetOpen = props.editorViewerSheetOpen as never;
  const endGestureHistory = props.endGestureHistory as never;
  const endSplitDrag = props.endSplitDrag as never;
  const endTopDockResize = props.endTopDockResize as never;
  const exportDialogEl = props.exportDialogEl as never;
  const f = props.f as never;
  const fid = props.fid as never;
  const floorMarkupTool = props.floorMarkupTool as never;
  const floorLineScope = props.floorLineScope as "formation" | "global" | undefined;
  const floorTextPlaceSession = props.floorTextPlaceSession as never;
  const floorTextSideSheetOpen = props.floorTextSideSheetOpen as never;
  const floorTextPreferredTab = props.floorTextPreferredTab as
    | "text"
    | "lights"
    | "scribble"
    | null
    | undefined;
  const setFloorTextPreferredTab = props.setFloorTextPreferredTab as
    | ((v: "text" | "lights" | "scribble" | null) => void)
    | undefined;
  const flowLibraryDialogEl = props.flowLibraryDialogEl as never;
  const fontFamily = props.fontFamily as never;
  const formationBoxManagerDialogEl = props.formationBoxManagerDialogEl as never;
  const formationPresetPickerSheetEl = props.formationPresetPickerSheetEl as never;
  const formationById = props.formationById as never;
  const formationId = props.formationId as never;
  const getWavePeaksSnapshot = props.getWavePeaksSnapshot as never;
  const grid = props.grid as never;
  const gridDepthCmInput = props.gridDepthCmInput as never;
  const gridNudgeDidRepeatRef = props.gridNudgeDidRepeatRef as never;
  const gridWidthCmInput = props.gridWidthCmInput as never;
  const hasRosterMembers = props.hasRosterMembers as never;
  const importCrewCsvFromStageToolbar = props.importCrewCsvFromStageToolbar as never;
  const exportCrewRosterSpreadsheet = props.exportCrewRosterSpreadsheet as
    | (() => void)
    | undefined;
  const input = props.input as never;
  const isPlaying = props.isPlaying as never;
  const jumpToPagerSlot = props.jumpToPagerSlot as never;
  const markHistorySkipNextPush = props.markHistorySkipNextPush as never;
  const me = props.me as never;
  const memberRosterSheetOpen = props.memberRosterSheetOpen as never;
  const mobileEditorToolsExpanded = props.mobileEditorToolsExpanded as never;
  const mobileEditorWaveExpanded = props.mobileEditorWaveExpanded as never;
  const mobileStackEditor = props.mobileStackEditor as never;
  const n = props.n as never;
  const next = props.next as never;
  const nudgeStageGridCm = props.nudgeStageGridCm as never;
  const onChange = props.onChange as never;
  const onFloorTextPlaceSessionChange = props.onFloorTextPlaceSessionChange as never;
  const onRosterConfirmReturnToTimeline = props.onRosterConfirmReturnToTimeline as never;
  const onSplitLostCapture = props.onSplitLostCapture as never;
  const onSplitPointerDown = props.onSplitPointerDown as never;
  const onSplitPointerMove = props.onSplitPointerMove as never;
  const onStageGridCmInput = props.onStageGridCmInput as never;
  const onTopDockResizeDoubleClick = props.onTopDockResizeDoubleClick as never;
  const onTopDockResizeDown = props.onTopDockResizeDown as never;
  const onTopDockResizeMove = props.onTopDockResizeMove as never;
  const onUpdateGlobalFloorMarkup = props.onUpdateGlobalFloorMarkup as never;
  const openAudioImport = props.openAudioImport as never;
  const p = props.p as never;
  const pathEditorCueId = props.pathEditorCueId as never;
  const performCloudSave = props.performCloudSave as never;
  const playbackAudioElement = props.playbackAudioElement as never;
  const playbackDancersForStage = props.playbackDancersForStage as never;
  const playbackFloorMarkupForStage = props.playbackFloorMarkupForStage as never;
  const playbackSetPiecesForStage = props.playbackSetPiecesForStage as never;
  const project = props.project as never;
  const projectName = props.projectName as never;
  const publicNarrowLayout = props.publicNarrowLayout as never;
  const publicViewTightHeight = props.publicViewTightHeight as never;
  const onViewerBarHeightChange = props.onViewerBarHeightChange as never;
  const resyncViewerPlayback = props.resyncViewerPlayback as never;
  const reloadViewerAudio = props.reloadViewerAudio as never;
  const raw = props.raw as never;
  const redo = props.redo as never;
  const result = props.result as never;
  const rightPaneCollapsed = props.rightPaneCollapsed as never;
  const rightPaneStackRef = props.rightPaneStackRef as never;
  const rightPaneTopSectionStyle = props.rightPaneTopSectionStyle as never;
  const rosterImportSheetEl = props.rosterImportSheetEl as never;
  const rosterOnlyMode = props.rosterOnlyMode as never;
  const row = props.row as never;
  const saveStageToFormationBox = props.saveStageToFormationBox as never;
  const saving = props.saving as never;
  const scale = props.scale as never;
  const selectedCue = props.selectedCue as never;
  const selectedCueId = props.selectedCueId as never;
  const selectedStageLightId = props.selectedStageLightId as
    | string
    | null
    | undefined;
  const setSelectedStageLightId = props.setSelectedStageLightId as
    | ((id: string | null) => void)
    | undefined;
  const serverId = props.serverId as never;
  const setAddCueDialogOpen = props.setAddCueDialogOpen as never;
  const setAiSuggestOpen = props.setAiSuggestOpen as never;
  const setChoreoMemberSheetOpen = props.setChoreoMemberSheetOpen as never;
  const applyChoreoStudentPick = props.applyChoreoStudentPick as never;
  const onViewerCuePrev = props.onViewerCuePrev as never;
  const onViewerCueNext = props.onViewerCueNext as never;
  const onViewerChromeInsetsChange = props.onViewerChromeInsetsChange as never;
  const onPickViewerAll = props.onPickViewerAll as never;
  const onPickViewerIndividual = props.onPickViewerIndividual as never;
  const viewerRosterMemberCount = props.viewerRosterMemberCount as never;
  const setCloudSaveDialogOpen = props.setCloudSaveDialogOpen as never;
  const setCueListModalOpen = props.setCueListModalOpen as never;
  const setCueListPortalEl = props.setCueListPortalEl as never;
  const setEditorSurfaceEl = props.setEditorSurfaceEl as never;
  const setEditorViewerPreviewPick = props.setEditorViewerPreviewPick as never;
  const setEditorViewerSheetOpen = props.setEditorViewerSheetOpen as never;
  const setFloorMarkupTool = props.setFloorMarkupTool as never;
  const setFloorLineScope = props.setFloorLineScope as
    | ((v: "formation" | "global" | ((prev: "formation" | "global") => "formation" | "global")) => void)
    | undefined;
  const setFloorTextPlaceSession = props.setFloorTextPlaceSession as never;
  const setFloorTextSideSheetOpen = props.setFloorTextSideSheetOpen as never;
  const setFlowLibraryOpen = props.setFlowLibraryOpen as never;
  const setMemberRosterSheetOpen = props.setMemberRosterSheetOpen as never;
  const setMobileEditorToolsExpanded = props.setMobileEditorToolsExpanded as never;
  const setMobileEditorWaveExpanded = props.setMobileEditorWaveExpanded as never;
  const setPathEditorCueId = props.setPathEditorCueId as never;
  const setPiecePickerOpen = props.setPiecePickerOpen as never;
  const setProjectSafe = props.setProjectSafe as never;
  const setRightPaneCollapsed = props.setRightPaneCollapsed as never;
  const setSelectedCueIds = props.setSelectedCueIds as never;
  const setSetPiecePickerOpen = props.setSetPiecePickerOpen as never;
  const setShareLinksOpen = props.setShareLinksOpen as never;
  const setShortcutsHelpOpen = props.setShortcutsHelpOpen as never;
  const setShowMotionArrows = props.setShowMotionArrows as never;
  const setStageAreaPresetList = props.setStageAreaPresetList as never;
  const setStageAreaPresetSelectNonce = props.setStageAreaPresetSelectNonce as never;
  const setStageAreaSettingsOpen = props.setStageAreaSettingsOpen as never;
  const setStagePreviewDancers = props.setStagePreviewDancers as never;
  const setStageSettingsOpen = props.setStageSettingsOpen as never;
  const setStageShapePickerOpen = props.setStageShapePickerOpen as never;
  const setStageView = props.setStageView as never;
  const setStageZenFullscreen = props.setStageZenFullscreen as never;
  const setTextPanelPortalEl = props.setTextPanelPortalEl as never;
  const shareLinksOpen = props.shareLinksOpen as never;
  const shareLinksUrls = props.shareLinksUrls as never;
  const shortcutsHelpOpen = props.shortcutsHelpOpen as never;
  const showMotionArrows = props.showMotionArrows as never;
  const showTopWaveDock = props.showTopWaveDock as never;
  const sortedCuesForEditor = props.sortedCuesForEditor as never;
  const stageAreaDraftHasMainFloor = props.stageAreaDraftHasMainFloor as never;
  const stageAreaPresetList = props.stageAreaPresetList as never;
  const stageAreaPresetSelectNonce = props.stageAreaPresetSelectNonce as never;
  const stageAreaSettingsDraft = props.stageAreaSettingsDraft as unknown as StageAreaSettingsDraft;
  const setStageAreaSettingsDraft = props.setStageAreaSettingsDraft as Dispatch<
    SetStateAction<StageAreaSettingsDraft>
  >;
  const stageAreaSettingsDraftRef = props.stageAreaSettingsDraftRef as never;
  const stageAreaSettingsOpen = props.stageAreaSettingsOpen as never;
  const stageBoardProject = props.stageBoardProject as never;
  const stagePreviewDancers = props.stagePreviewDancers as never;
  const stageRedoDisabled = props.stageRedoDisabled as never;
  const stageSectionRef = props.stageSectionRef as never;
  const stageSettingsOpen = props.stageSettingsOpen as never;
  const stageShapePickerOpen = props.stageShapePickerOpen as never;
  const stageUndoDisabled = props.stageUndoDisabled as never;
  const stageView = props.stageView as never;
  const stageZenLayout = props.stageZenLayout as never;
  const startGridNudgeRepeat = props.startGridNudgeRepeat as never;
  const stopGridNudgeRepeat = props.stopGridNudgeRepeat as never;
  const studentViewerFocusForStage = props.studentViewerFocusForStage as never;
  const t = props.t as never;
  const text = props.text as never;
  const textPanelPortalEl = props.textPanelPortalEl as never;
  const timelinePanelEl = props.timelinePanelEl as never;
  const timelineRef = props.timelineRef as never;
  const title = props.title as never;
  const topDockSectionRef = props.topDockSectionRef as never;
  const undo = props.undo as never;
  const v = props.v as never;
  const viewerLocalStorageKey = props.viewerLocalStorageKey as never;
  const wideBottomDockPx = props.wideBottomDockPx as never;
  const wideEditorLayout = props.wideEditorLayout as never;
  const workbenchInRightRail = props.workbenchInRightRail as never;
  const xPct = props.xPct as never;
  const yPct = props.yPct as never;

  const attachCueListPortalEl = useSafeElementRef(setCueListPortalEl);
  const attachTextPanelPortalEl = useSafeElementRef(setTextPanelPortalEl);

  return (
    <>
      {showTopWaveDock ? (
        <>
          {cueListModalOpen ? (
            <EditorSideSheet
              open
              zIndex={2200}
              width="min(300px, calc(100vw - 16px))"
              onClose={() => setCueListModalOpen(false)}
              ariaLabelledBy="cue-list-modal-title"
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  height: "100%",
                  minHeight: 0,
                  background: shell.surface,
                }}
              >
                {/* ── ヘッダー ── */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "11px 14px",
                    borderBottom: `1px solid ${shell.borderStrong}`,
                    flexShrink: 0,
                    background: shell.bgChrome,
                  }}
                >
                  <h2
                    id="cue-list-modal-title"
                    style={{
                      margin: 0,
                      fontSize: "13px",
                      fontWeight: 700,
                      color: shell.text,
                      display: "flex",
                      alignItems: "center",
                      gap: 7,
                      letterSpacing: "0.03em",
                    }}
                  >
                    <span style={{ color: shell.accent, display: "flex", opacity: 0.9 }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/>
                        <line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>
                      </svg>
                    </span>
                    キュー一覧
                  </h2>
                  <button
                    type="button"
                    aria-label={t("editor.layout.close")}
                    onClick={() => setCueListModalOpen(false)}
                    style={{
                      background: "transparent",
                      border: `1px solid ${shell.border}`,
                      borderRadius: 6,
                      color: shell.textMuted,
                      fontSize: 16,
                      lineHeight: 1,
                      padding: "3px 9px",
                      cursor: "pointer",
                      transition: "all 0.15s",
                    }}
                  >
                    ×
                  </button>
                </div>
                {/* ── シンプルキュー一覧 ── */}
                <div style={{ flex: "1 1 auto", overflowY: "auto", padding: "8px 10px", display: "flex", flexDirection: "column", gap: 4 }}>
                  {project ? (
                    cuesSortedForStageJump.length === 0 ? (
                      <p style={{ fontSize: 12, color: shell.textMuted, textAlign: "center", padding: "24px 0" }}>
                        キューがありません。
                      </p>
                    ) : (
                      cuesSortedForStageJump.map((cue, idx) => {
                        const isSelected = selectedCueId === cue.id;
                        const canEditCues = project.viewMode !== "view";
                        const fmtSec = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
                        return (
                          <div
                            key={cue.id}
                            style={{
                              display: "flex",
                              alignItems: "stretch",
                              gap: 6,
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCueIds([cue.id]);
                                setCueListModalOpen(false);
                              }}
                              style={{
                                flex: 1,
                                minWidth: 0,
                                textAlign: "left",
                                borderRadius: 8,
                                border: `1px solid ${isSelected ? shell.accent : shell.border}`,
                                background: isSelected ? "rgba(99,102,241,0.12)" : "rgba(255,255,255,0.03)",
                                padding: "8px 10px",
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                cursor: "pointer",
                                transition: "background 0.12s, border-color 0.12s",
                              }}
                            >
                              <span style={{
                                width: 22, height: 22, borderRadius: 6, flexShrink: 0,
                                background: isSelected ? "rgba(99,102,241,0.3)" : "rgba(255,255,255,0.06)",
                                color: isSelected ? "#a5b4fc" : shell.textMuted,
                                fontSize: 10, fontWeight: 700,
                                display: "flex", alignItems: "center", justifyContent: "center",
                              }}>
                                {idx + 1}
                              </span>
                              <span style={{ flex: 1, minWidth: 0 }}>
                                <span style={{ display: "block", fontSize: 12, fontWeight: 600, color: shell.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {cue.name || t("editor.layout.cueName", { n: idx + 1 })}
                                </span>
                                <span style={{ display: "block", fontSize: 11, color: shell.textMuted, marginTop: 2 }}>
                                  {fmtSec(cue.tStartSec)} – {fmtSec(cue.tEndSec)}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              aria-label={`${cue.name || t("editor.layout.cueName", { n: idx + 1 })}を削除`}
                              title="削除"
                              disabled={!canEditCues}
                              onClick={() => {
                                if (!canEditCues || !project) return;
                                const deleted = new Set([cue.id]);
                                const pick = pickCueAfterDelete(project.cues, deleted);
                                setProjectSafe((prev: { cues: typeof project.cues }) => ({
                                  ...prev,
                                  cues: sortCuesByStart(prev.cues.filter((c) => c.id !== cue.id)),
                                }));
                                setSelectedCueIds((prev: string[]) => {
                                  const list = Array.isArray(prev) ? prev : [];
                                  if (!list.includes(cue.id)) return list;
                                  return pick ? [pick.id] : [];
                                });
                              }}
                              style={{
                                flexShrink: 0,
                                width: 44,
                                borderRadius: 8,
                                border: "1px solid rgba(196,30,58,0.35)",
                                background: "rgba(196,30,58,0.14)",
                                color: "#fca5a5",
                                fontSize: 18,
                                fontWeight: 700,
                                lineHeight: 1,
                                cursor: canEditCues ? "pointer" : "not-allowed",
                                opacity: canEditCues ? 1 : 0.35,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                padding: 0,
                              }}
                            >
                              ×
                            </button>
                          </div>
                        );
                      })
                    )
                  ) : null}
                </div>
                {/* ポータルターゲット（非表示で維持） */}
                <div
                  ref={attachCueListPortalEl}
                  aria-hidden
                  style={{ position: "absolute", left: -32000, top: 0, width: 400, height: 520, overflow: "hidden", opacity: 0, pointerEvents: "none", zIndex: -1, display: "flex", flexDirection: "column" }}
                />
              </div>
            </EditorSideSheet>
          ) : (
            <div
              ref={attachCueListPortalEl}
              aria-hidden
              style={{
                position: "fixed",
                left: -32000,
                top: 0,
                width: 400,
                height: 520,
                overflow: "hidden",
                opacity: 0,
                pointerEvents: "none",
                zIndex: -1,
                display: "flex",
                flexDirection: "column",
              }}
            />
          )}
        </>
      ) : null}

      {/* ── メンバー表示 SideSheet ── */}
      <EditorSideSheet
        open={memberRosterSheetOpen}
        zIndex={2200}
        width="min(520px, calc(100vw - 16px))"
        onClose={() => setMemberRosterSheetOpen(false)}
        ariaLabelledBy="member-roster-sheet-title"
      >
        <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0, background: shell.surface }}>
          {/* ヘッダー */}
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            gap: 8, padding: "11px 14px",
            borderBottom: `1px solid ${shell.borderStrong}`,
            flexShrink: 0, background: shell.bgChrome,
          }}>
            <h2 id="member-roster-sheet-title" style={{
              margin: 0, fontSize: "13px", fontWeight: 700, color: shell.text,
              display: "flex", alignItems: "center", gap: 7, letterSpacing: "0.03em",
              minWidth: 0,
            }}>
              <span style={{ color: shell.accent, display: "flex", opacity: 0.9 }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/>
                  <line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/>
                </svg>
              </span>
              メンバー
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
              {exportCrewRosterSpreadsheet ? (
                <button
                  type="button"
                  disabled={
                    project?.viewMode === "view" ||
                    !(project?.crews?.some((c) => c.members.length > 0) ?? false)
                  }
                  title="アプリで編集したスキル・学年・身長などを Excel / スプレッドシート用ファイルに書き出します"
                  onClick={() => exportCrewRosterSpreadsheet()}
                  style={{
                    height: 28,
                    padding: "0 10px",
                    borderRadius: 6,
                    border: `1px solid ${shell.border}`,
                    background: "rgba(255,255,255,0.06)",
                    color: shell.text,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor:
                      project?.viewMode === "view" ||
                      !(project?.crews?.some((c) => c.members.length > 0) ?? false)
                        ? "not-allowed"
                        : "pointer",
                    opacity:
                      project?.viewMode === "view" ||
                      !(project?.crews?.some((c) => c.members.length > 0) ?? false)
                        ? 0.45
                        : 1,
                    whiteSpace: "nowrap",
                  }}
                >
                  表に書き出し
                </button>
              ) : null}
              <button
                type="button"
                aria-label={t("editor.layout.close")}
                onClick={() => setMemberRosterSheetOpen(false)}
                style={{ background: "transparent", border: `1px solid ${shell.border}`, borderRadius: 6, color: shell.textMuted, fontSize: 16, lineHeight: 1, padding: "3px 9px", cursor: "pointer" }}
              >×</button>
            </div>
          </div>
          {/* 本文 */}
          <div style={{ flex: "1 1 auto", overflowY: "auto", padding: "8px 10px", display: "flex", flexDirection: "column", gap: 4 }}>
            {(() => {
              const fid =
                (selectedCue as { formationId?: string } | null | undefined)
                  ?.formationId ?? project?.activeFormationId;
              const formation = fid ? formationById.get(fid) : null;
              if (!formation || formation.dancers.length === 0) {
                return (
                  <p style={{ fontSize: 12, color: shell.textMuted, textAlign: "center", padding: "32px 0" }}>
                    このフォーメーションにメンバーがいません。<br />
                    ＋ボタンでメンバーを追加してください。
                  </p>
                );
              }
              const viewOnly = project?.viewMode === "view";
              const rosterMemberCount = Math.max(
                formation.dancers.length,
                countProjectRosterMembers(project?.crews)
              );
              const selectStyle: CSSProperties = {
                height: 26,
                maxWidth: "100%",
                boxSizing: "border-box",
                borderRadius: 6,
                border: `1px solid ${shell.border}`,
                background: "rgba(255,255,255,0.04)",
                color: shell.text,
                fontSize: 10,
                fontWeight: 600,
                padding: "0 2px",
                outline: "none",
                cursor: viewOnly ? "default" : "pointer",
              };
              const checkedIds = formation.dancers
                .filter((d) => rosterCheckedIds.has(d.id))
                .map((d) => d.id);
              const allChecked =
                checkedIds.length === formation.dancers.length;
              const cueIdForEdit =
                (selectedCue as { id?: string } | null | undefined)?.id ??
                (typeof selectedCueId === "string" ? selectedCueId : null);
              const bulkBtnStyle = (danger: boolean): CSSProperties => ({
                height: 28,
                padding: "0 10px",
                borderRadius: 6,
                border: danger
                  ? "1px solid rgba(248,113,113,0.45)"
                  : `1px solid ${shell.border}`,
                background: danger
                  ? "rgba(127,29,29,0.35)"
                  : "rgba(255,255,255,0.06)",
                color: danger ? "#fecaca" : shell.text,
                fontSize: 11,
                fontWeight: 700,
                cursor: checkedIds.length === 0 ? "not-allowed" : "pointer",
                opacity: checkedIds.length === 0 ? 0.45 : 1,
                whiteSpace: "nowrap",
              });
              const bulkBar = viewOnly ? null : (
                <div
                  key="__roster-bulk"
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 6,
                    padding: "4px 4px 8px",
                    marginBottom: 2,
                    borderBottom: `1px solid ${shell.border}`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      width: "100%",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontSize: 11, color: shell.textMuted }}>
                      並び替え
                    </span>
                    {(
                      [
                        ["height", "身長順", "低い順", "高い順"],
                        ["grade", "学年順", "下の学年から", "上の学年から"],
                        ["skill", "スキル順", "上手い順", "下から"],
                      ] as const
                    ).map(([key, label, ascHint, descHint]) => {
                      const active = rosterSort?.key === key;
                      const nextDir: "asc" | "desc" =
                        active && rosterSort?.dir === "asc" ? "desc" : "asc";
                      return (
                        <button
                          key={key}
                          type="button"
                          title={`${label}（押すたびに ${ascHint}／${descHint} を切り替え）`}
                          onClick={() => {
                            if (!fid) return;
                            setProjectSafe((p) =>
                              sortFormationDancersInProject(p, fid, key, nextDir)
                            );
                            setRosterSort({ key, dir: nextDir });
                          }}
                          style={{
                            ...bulkBtnStyle(false),
                            cursor: "pointer",
                            opacity: 1,
                            border: active
                              ? "1px solid rgba(251,191,36,0.85)"
                              : `1px solid ${shell.border}`,
                            background: active
                              ? "rgba(251,191,36,0.14)"
                              : "rgba(255,255,255,0.06)",
                          }}
                        >
                          {label}
                          {active
                            ? rosterSort?.dir === "asc"
                              ? ` ↑ ${ascHint}`
                              : ` ↓ ${descHint}`
                            : ""}
                        </button>
                      );
                    })}
                  </div>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                      fontSize: 11,
                      color: shell.textMuted,
                      cursor: "pointer",
                      marginRight: "auto",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={allChecked}
                      ref={(el) => {
                        if (el) {
                          el.indeterminate =
                            checkedIds.length > 0 && !allChecked;
                        }
                      }}
                      onChange={() =>
                        setRosterCheckedIds(
                          allChecked
                            ? new Set()
                            : new Set(formation.dancers.map((d) => d.id))
                        )
                      }
                    />
                    {checkedIds.length > 0
                      ? `${checkedIds.length}人選択中`
                      : "全員選択"}
                  </label>
                  <button
                    type="button"
                    disabled={checkedIds.length === 0}
                    title="チェックしたメンバーだけ舞台上に残し、それ以外を舞台そでに待機させます（このキュー）"
                    onClick={() => {
                      if (!fid || checkedIds.length === 0) return;
                      setProjectSafe((p) =>
                        moveOtherMembersToWings(p, {
                          formationId: fid,
                          cueId: cueIdForEdit,
                          keepDancerIds: checkedIds,
                        })
                      );
                      setStagePreviewDancers?.(null);
                    }}
                    style={bulkBtnStyle(false)}
                  >
                    選んだメンバーだけ舞台に残す
                  </button>
                  <button
                    type="button"
                    disabled={checkedIds.length === 0}
                    title="チェックしたメンバーを削除。キューが複数あるときは、このキューだけか全キューかを選べます"
                    onClick={() => {
                      if (!fid || checkedIds.length === 0 || !project) return;
                      if (shouldConfirmMemberDeleteScope(project)) {
                        setMemberDeletePending({
                          formationId: fid,
                          cueId: cueIdForEdit,
                          dancerIds: checkedIds,
                          label:
                            checkedIds.length === 1
                              ? formation.dancers.find((d) => d.id === checkedIds[0])
                                  ?.label || "メンバー"
                              : "メンバー",
                        });
                        return;
                      }
                      setProjectSafe((p) =>
                        removeMembersFromStage(p, {
                          formationId: fid,
                          cueId: cueIdForEdit,
                          dancerIds: checkedIds,
                          scope: "cue",
                        })
                      );
                      setStagePreviewDancers?.(null);
                      setRosterCheckedIds(new Set());
                    }}
                    style={bulkBtnStyle(true)}
                  >
                    選んだメンバーを削除
                  </button>
                </div>
              );
              const rows = formation.dancers.map((dancer, idx) => {
                const colorIdx = modDancerColorIndex(dancer.colorIndex);
                const colorHex = DANCER_COLOR_PALETTE_HEX[colorIdx]!;
                const badgeLabel = dancer.markerBadge ?? String(idx + 1);
                const fields = project
                  ? resolveMemberRosterFields(dancer, project)
                  : {
                      heightCm: dancer.heightCm,
                      gradeLabel: dancer.gradeLabel,
                      skillRankLabel: dancer.skillRankLabel,
                    };
                const gradeOpts = memberRosterSelectOptions(
                  MEMBER_ROSTER_GRADE_OPTIONS,
                  fields.gradeLabel
                );
                const skillOpts = memberRosterSelectOptions(
                  memberRosterSkillOptions(rosterMemberCount),
                  fields.skillRankLabel
                );
                const heightOpts = memberRosterHeightSelectOptions(fields.heightCm);
                const patchDancer = (
                  patch: Parameters<typeof patchMemberRosterDancerInProject>[3]
                ) => {
                  if (!fid || viewOnly) return;
                  setProjectSafe((p) =>
                    patchMemberRosterDancerInProject(p, fid, dancer.id, patch)
                  );
                };
                return (
                  <div
                    key={dancer.id}
                    data-roster-row={dancer.id}
                    onDragOver={
                      viewOnly
                        ? undefined
                        : (e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                            if (rosterDragOver !== idx) setRosterDragOver(idx);
                          }
                    }
                    onDrop={
                      viewOnly
                        ? undefined
                        : (e) => {
                            e.preventDefault();
                            const raw = e.dataTransfer.getData("text/plain");
                            const from = Number.parseInt(raw, 10);
                            setRosterDragFrom(null);
                            setRosterDragOver(null);
                            if (!Number.isFinite(from) || from === idx || !fid) {
                              return;
                            }
                            setProjectSafe((p) =>
                              reorderFormationDancersInProject(p, fid, from, idx)
                            );
                          }
                    }
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "4px 6px",
                      borderRadius: 8,
                      border: `1px solid ${
                        rosterDragOver === idx && rosterDragFrom !== idx
                          ? "rgba(251,191,36,0.85)"
                          : shell.border
                      }`,
                      background:
                        rosterDragFrom === idx
                          ? "rgba(251,191,36,0.1)"
                          : "rgba(255,255,255,0.025)",
                      minWidth: 0,
                      opacity: rosterDragFrom === idx ? 0.72 : 1,
                    }}
                  >
                    {!viewOnly ? (
                      <button
                        type="button"
                        draggable
                        aria-label="ドラッグして並び替え"
                        title="上下にドラッグして並び替え"
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", String(idx));
                          e.dataTransfer.effectAllowed = "move";
                          setRosterDragFrom(idx);
                          setRosterDragOver(idx);
                        }}
                        onDragEnd={() => {
                          setRosterDragFrom(null);
                          setRosterDragOver(null);
                        }}
                        style={{
                          flexShrink: 0,
                          width: 18,
                          height: 26,
                          padding: 0,
                          border: "none",
                          borderRadius: 4,
                          background: "transparent",
                          color: shell.textMuted,
                          cursor: "grab",
                          fontSize: 12,
                          lineHeight: 1,
                          letterSpacing: -1,
                          touchAction: "none",
                        }}
                      >
                        ⠿
                      </button>
                    ) : null}
                    {!viewOnly ? (
                      <input
                        type="checkbox"
                        aria-label="選択"
                        checked={rosterCheckedIds.has(dancer.id)}
                        onChange={() =>
                          setRosterCheckedIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(dancer.id)) next.delete(dancer.id);
                            else next.add(dancer.id);
                            return next;
                          })
                        }
                        style={{ flexShrink: 0, margin: 0, cursor: "pointer" }}
                      />
                    ) : null}
                    <select
                      aria-label="色"
                      title="色"
                      disabled={viewOnly}
                      value={colorIdx}
                      onChange={(e) =>
                        patchDancer({ colorIndex: Number(e.target.value) })
                      }
                      style={{
                        ...selectStyle,
                        width: 28,
                        flexShrink: 0,
                        background: colorHex,
                        color: "#0f172a",
                        textAlign: "center",
                        padding: 0,
                      }}
                    >
                      {DANCER_COLOR_PALETTE_HEX.map((hex, ci) => (
                        <option key={hex} value={ci} style={{ background: hex, color: "#0f172a" }}>
                          {ci + 1}
                        </option>
                      ))}
                    </select>
                    <span
                      style={{
                        flexShrink: 0,
                        width: 18,
                        textAlign: "center",
                        fontSize: 10,
                        fontWeight: 700,
                        color: shell.textMuted,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {badgeLabel}
                    </span>
                    <input
                      type="text"
                      value={dancer.label ?? ""}
                      placeholder={t("editor.layout.dancerPlaceholder", { n: idx + 1 })}
                      disabled={viewOnly}
                      onChange={(e) => patchDancer({ label: e.target.value })}
                      style={{
                        flex: "1 1 72px",
                        minWidth: 56,
                        height: 26,
                        boxSizing: "border-box",
                        background: "rgba(255,255,255,0.04)",
                        border: `1px solid ${shell.border}`,
                        borderRadius: 6,
                        color: shell.text,
                        fontSize: 11,
                        padding: "0 6px",
                        outline: "none",
                      }}
                    />
                    <select
                      aria-label="学年"
                      title="学年"
                      disabled={viewOnly}
                      value={fields.gradeLabel?.trim() ?? ""}
                      onChange={(e) =>
                        patchDancer({ gradeLabel: e.target.value })
                      }
                      style={{ ...selectStyle, width: 52, flexShrink: 0 }}
                    >
                      <option value="">学年</option>
                      {gradeOpts.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="身長"
                      title="身長（cm）"
                      disabled={viewOnly}
                      value={
                        typeof fields.heightCm === "number" &&
                        Number.isFinite(fields.heightCm)
                          ? String(Math.round(fields.heightCm))
                          : ""
                      }
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (!raw) {
                          patchDancer({ heightCm: undefined });
                          return;
                        }
                        const h = Number(raw);
                        patchDancer({
                          heightCm:
                            Number.isFinite(h) && h > 0 && h < 300
                              ? h
                              : undefined,
                        });
                      }}
                      style={{ ...selectStyle, width: 54, flexShrink: 0 }}
                    >
                      <option value="">身長</option>
                      {heightOpts.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="スキル"
                      title="スキル"
                      disabled={viewOnly}
                      value={fields.skillRankLabel?.trim() ?? ""}
                      onChange={(e) =>
                        patchDancer({ skillRankLabel: e.target.value })
                      }
                      style={{ ...selectStyle, width: 52, flexShrink: 0 }}
                    >
                      <option value="">Sk</option>
                      {skillOpts.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    {!viewOnly ? (
                      <button
                        type="button"
                        aria-label="削除"
                        title="舞台から削除"
                        onClick={() => {
                          const editFid =
                            (selectedCue as { formationId?: string } | null | undefined)
                              ?.formationId ?? project?.activeFormationId;
                          if (!editFid || !project) return;
                          const cueId =
                            (selectedCue as { id?: string } | null | undefined)?.id ??
                            (typeof selectedCueId === "string" ? selectedCueId : null);
                          const run = (scope: MemberDeleteScope) => {
                            setProjectSafe((p) =>
                              removeMembersFromStage(p, {
                                formationId: editFid,
                                cueId,
                                dancerIds: [dancer.id],
                                scope,
                              })
                            );
                            setStagePreviewDancers?.(null);
                            setMemberDeletePending(null);
                          };
                          if (shouldConfirmMemberDeleteScope(project)) {
                            setMemberDeletePending({
                              formationId: editFid,
                              cueId,
                              dancerIds: [dancer.id],
                              label: dancer.label || "メンバー",
                            });
                            return;
                          }
                          run("cue");
                        }}
                        style={{
                          flexShrink: 0,
                          width: 24,
                          height: 26,
                          borderRadius: 6,
                          border: "1px solid rgba(248,113,113,0.45)",
                          background: "rgba(127,29,29,0.35)",
                          color: "#fecaca",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          padding: 0,
                          lineHeight: 1,
                        }}
                      >
                        ×
                      </button>
                    ) : null}
                  </div>
                );
              });
              return (
                <>
                  {bulkBar}
                  {rows}
                </>
              );
            })()}
          </div>
          {/* フッター：全フォーメーションに名前を反映 */}
          {project?.viewMode !== "view" && (() => {
            const fid =
              (selectedCue as { formationId?: string } | null | undefined)
                ?.formationId ?? project?.activeFormationId;
            const formation = fid ? formationById.get(fid) : null;
            /** crew メンバーのうち未配置のものがあるか */
            const unplacedCount = (() => {
              if (!formation || !project) return 0;
              const placedIds = new Set(
                formation.dancers.map((d) => d.crewMemberId).filter(Boolean) as string[]
              );
              let n = 0;
              for (const crew of project.crews) {
                for (const m of crew.members) {
                  if (!placedIds.has(m.id)) n++;
                }
              }
              return n;
            })();
            return (
              <div style={{ padding: "10px 12px", borderTop: `1px solid ${shell.borderStrong}`, flexShrink: 0, display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={addDancerFromStageToolbar}
                  style={{ ...btnSecondary, fontSize: 12, padding: "7px 12px", borderRadius: 8, display: "flex", alignItems: "center", gap: 5, flex: "0 0 auto", justifyContent: "center" }}
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  追加
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!project || !fid) { setMemberRosterSheetOpen(false); return; }
                    setProjectSafe((p) => {
                      if (p.viewMode === "view") return p;
                      const f = p.formations.find((x) => x.id === fid);
                      if (!f) return { ...p, rosterHidesTimeline: false };

                      // crew メンバーを import 順に並べる
                      const placedIds = new Set(
                        f.dancers.map((d) => d.crewMemberId).filter(Boolean) as string[]
                      );
                      let order = 0;
                      const toAdd: Array<{ crewId: string; member: { id: string; label: string; colorIndex: number; heightCm?: number; gradeLabel?: string; skillRankLabel?: string }; importOrder: number }> = [];
                      for (const crew of p.crews) {
                        for (const m of crew.members) {
                          if (!placedIds.has(m.id)) {
                            toAdd.push({ crewId: crew.id, member: m, importOrder: order });
                          }
                          order++;
                        }
                      }

                      if (toAdd.length === 0) {
                        // すでに全員配置済み → シートを閉じるだけ
                        return { ...p, rosterHidesTimeline: false };
                      }

                      const existing = [...f.dancers];
                      const total = existing.length + toAdd.length;
                      const opts = {
                        dancerSpacingMm: p.dancerSpacingMm,
                        stageWidthMm: p.stageWidthMm,
                      };
                      const placeholders: DancerSpot[] = [
                        ...existing,
                        ...toAdd.map((row) => {
                          const m = row.member;
                          return {
                            id: crypto.randomUUID(),
                            label: m.label.trim().slice(0, 120) || "?",
                            ...(m.labelPrefix?.trim()
                              ? { labelPrefix: m.labelPrefix.trim().slice(0, 8) }
                              : {}),
                            markerBadge: "",
                            xPct: 50,
                            yPct: 40,
                            colorIndex: modDancerColorIndex(m.colorIndex),
                            crewMemberId: m.id,
                            ...(typeof m.heightCm === "number" ? { heightCm: m.heightCm } : {}),
                            ...(m.gradeLabel?.trim() ? { gradeLabel: m.gradeLabel.trim().slice(0, 32) } : {}),
                            ...(m.skillRankLabel?.trim() ? { skillRankLabel: m.skillRankLabel.trim().slice(0, 24) } : {}),
                          } satisfies DancerSpot;
                        }),
                      ];
                      const positioned = dancersForLayoutPreset(total, DEFAULT_ROSTER_CONFIRM_PRESET, opts);
                      const merged = transferDancerIdentitiesByOrder(positioned, placeholders);

                      // キューがなければ先頭キューを自動生成
                      const sortedCues = sortCuesByStart(p.cues);
                      const ensuredCues =
                        sortedCues.length > 0
                          ? p.cues
                          : [
                              {
                                id: crypto.randomUUID(),
                                tStartSec: 0,
                                tEndSec: Math.max(
                                  MIN_CUE_DURATION_SEC,
                                  DEFAULT_CUE_SPAN_WITH_AUDIO_SEC
                                ),
                                formationId: fid,
                              },
                            ];

                      return {
                        ...p,
                        cues: ensuredCues,
                        rosterHidesTimeline: false,
                        dancerLabelPosition: "below",
                        dancerMarkerDiameterPx: dancerMarkerDiameterAfterRosterImport(
                          p.dancerMarkerDiameterPx
                        ),
                        formations: p.formations.map((fm) =>
                          fm.id === fid
                            ? { ...fm, dancers: merged, confirmedDancerCount: merged.length }
                            : fm
                        ),
                      };
                    });
                    setMemberRosterSheetOpen(false);
                  }}
                  style={{ ...btnAccent, fontSize: 12, padding: "7px 14px", borderRadius: 8, display: "flex", alignItems: "center", gap: 5, flex: 1, justifyContent: "center" }}
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  {unplacedCount > 0
                    ? t("editor.layout.confirmStageWithCount", { n: unplacedCount })
                    : t("editor.layout.confirmStage")}
                </button>
              </div>
            );
          })()}
        </div>
      </EditorSideSheet>

      {stageAreaSettingsOpen ? (
        <StageAreaSettingsSheet
          stageAreaSettingsOpen={stageAreaSettingsOpen}
          onClose={() => closeStageAreaSettings()}
        >
          <div style={{ padding: "6px 10px 8px", display: "flex", flexDirection: "column", gap: 0 }}>
            {/* ── Header ── */}
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              gap: 6, marginBottom: 4, paddingBottom: 4,
              borderBottom: "1px solid rgba(99,102,241,0.2)",
            }}>
              <h3 id="stage-area-settings-title" style={{
                margin: 0, fontSize: 13, fontWeight: 700, color: "#e2e8f0",
                display: "flex", alignItems: "center", gap: 6,
              }}>
                <span style={{ color: "rgba(129,140,248,0.9)", display: "flex" }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <line x1="3" y1="9" x2="21" y2="9" />
                    <line x1="9" y1="21" x2="9" y2="9" />
                  </svg>
                </span>
                舞台設定
              </h3>
              <button type="button" aria-label={t("editor.layout.close")}
                onClick={() => closeStageAreaSettings()}
                style={{ ...btnSecondary, fontSize: 16, lineHeight: 1, padding: "2px 10px" }}
              >×</button>
            </div>

            {/* ── CARD A: ステージ寸法 ── */}
            <div style={{ ...STAGE_AREA_SHEET_SECTION }}>
              <div style={{ fontSize: 9, fontWeight: 700, color: "rgba(129,140,248,0.8)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4, display: "flex", alignItems: "center", gap: 6 }}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M2 20L20 2M7 20l1.5-1.5M12 20l1.5-1.5M17 20l1.5-1.5M2 7l1.5-1.5M2 12l1.5-1.5M2 17l1.5-1.5"/></svg>
                ステージ寸法
              </div>

              {/* 客席位置トグル */}
              <div style={{ marginBottom: 7 }}>
                <div style={{ fontSize: 10, color: "rgba(100,116,139,0.8)", marginBottom: 5 }}>{t("editor.layout.audienceEdge")}</div>
                <div style={{ display: "flex", gap: 6 }}>
                  {(["bottom", "top"] as const).map((edge) => {
                    const active = stageAreaSettingsDraft.audienceEdge === edge;
                    return (
                      <button key={edge} type="button"
                        disabled={project.viewMode === "view"}
                        onClick={() => setStageAreaSettingsDraft((d) => ({ ...d, audienceEdge: edge }))}
                        style={{
                          flex: 1, padding: "7px 10px", borderRadius: 8,
                          border: active ? "1px solid rgba(252,211,77,0.7)" : "1px solid rgba(51,65,85,0.8)",
                          background: active ? "rgba(252,211,77,0.1)" : "rgba(15,23,42,0.5)",
                          color: active ? "#fcd34d" : "rgba(148,163,184,0.7)",
                          fontSize: 11, fontWeight: active ? 700 : 400,
                          cursor: project.viewMode === "view" ? "not-allowed" : "pointer",
                          display: "flex", alignItems: "center", justifyContent: "center", gap: 5,
                          transition: "all 0.15s",
                          boxShadow: active ? "0 0 10px rgba(252,211,77,0.2)" : "none",
                        }}
                      >
                        {edge === "bottom"
                          ? <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9" /></svg>{t("editor.layout.audienceBottom")}</>
                          : <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="18 15 12 9 6 15" /></svg>{t("editor.layout.audienceTop")}</>
                        }
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 寸法入力 */}
              <StageAreaDimensionRows
                disabled={project.viewMode === "view"}
                draft={stageAreaSettingsDraft}
                onChangeDraft={setStageAreaSettingsDraft}
              />


            </div>

            {/* ── CARD B: グリッド・表示設定 ── */}
            <div style={{ ...STAGE_AREA_SHEET_SECTION }}>
              <div style={{ fontSize: 9, fontWeight: 700, color: "rgba(129,140,248,0.8)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4, display: "flex", alignItems: "center", gap: 6 }}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
                グリッド・表示
              </div>

              {/* グリッド間隔（場ミリと同じ m/cm） */}
              {stageAreaDraftHasMainFloor && (
                <div style={{ marginBottom: 6 }}>
                  <div style={{ fontSize: 10, color: "#94a3b8", marginBottom: 4 }}>
                    グリッド線の間隔
                  </div>
                  <StageAreaGridSpacingControls
                    disabled={project.viewMode === "view"}
                    draft={stageAreaSettingsDraft}
                    onChangeDraft={setStageAreaSettingsDraft}
                  />
                </div>
              )}

              {/* 縦線・横線トグル */}
              <div style={{ marginBottom: 7 }}>
                <div style={{ fontSize: 10, color: "#94a3b8", marginBottom: 4 }}>{t("editor.layout.gridLines")}</div>
                <StageAreaGridVisibilityToggles
                  disabled={project.viewMode === "view"}
                  hasMainFloor={stageAreaDraftHasMainFloor}
                  verticalEnabled={stageAreaSettingsDraft.stageGridLinesVerticalEnabled}
                  horizontalEnabled={stageAreaSettingsDraft.stageGridLinesHorizontalEnabled}
                  onChangeDraft={setStageAreaSettingsDraft}
                />
              </div>

              {/* 名前の位置 — アイコン付きセグメント */}
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 10, color: "#94a3b8", marginBottom: 4 }}>{t("editor.layout.dancerLabelPosition")}</div>
                <div style={{ display: "flex", gap: 6 }} title={t("editor.layout.labelPickerHint")}>
                  {([
                    { val: "inside", label: "○の中", icon: (
                      <svg width="22" height="22" viewBox="0 0 32 32" fill="none">
                        <circle cx="16" cy="16" r="12" stroke="currentColor" strokeWidth="2"/>
                        <text x="16" y="21" textAnchor="middle" fontSize="13" fill="currentColor" fontWeight="700">A</text>
                      </svg>
                    )},
                    { val: "below", label: "○の外", icon: (
                      <svg width="22" height="22" viewBox="0 0 32 32" fill="none">
                        <circle cx="16" cy="11" r="7" stroke="currentColor" strokeWidth="2"/>
                        <text x="16" y="29" textAnchor="middle" fontSize="12" fill="currentColor" fontWeight="700">A</text>
                      </svg>
                    )},
                  ] as const).map(({ val, label, icon }) => {
                    const active = stageAreaSettingsDraft.dancerLabelPosition === val;
                    return (
                      <button key={val} type="button"
                        disabled={project.viewMode === "view"}
                        onClick={() => {
                          setStageAreaSettingsDraft((d) => ({
                            ...d,
                            dancerLabelPosition: val,
                          }));
                          if (project.viewMode === "view") return;
                          setProjectSafe((p) =>
                            withDancerLabelPosition(p, val)
                          );
                        }}
                        style={{
                          flex: 1, padding: "4px 6px", borderRadius: 6,
                          border: active ? "1px solid rgba(99,102,241,0.8)" : "1px solid rgba(51,65,85,0.7)",
                          background: active ? "rgba(99,102,241,0.2)" : "rgba(15,23,42,0.5)",
                          color: active ? "#a5b4fc" : "rgba(148,163,184,0.6)",
                          fontSize: 10, fontWeight: active ? 700 : 400,
                          cursor: project.viewMode === "view" ? "not-allowed" : "pointer",
                          display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
                        }}
                      >
                        {icon}
                        <span style={{ fontSize: 10 }}>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ヘソ・センターマーク・そで幕 */}
              <div style={{ borderTop: "1px solid rgba(51,65,85,0.5)", paddingTop: 4 }}>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 11,
                    color: "#e2e8f0",
                    marginBottom: 4,
                    cursor: project.viewMode === "view" ? "not-allowed" : "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    disabled={project.viewMode === "view"}
                    checked={stageAreaSettingsDraft.stageHesoVisible}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setStageAreaSettingsDraft((d) => ({
                        ...d,
                        stageHesoVisible: checked,
                        stageCenterMarks: ensureCenterMarksWhenVisible(
                          checked,
                          d.stageCenterMarks
                        ),
                      }));
                    }}
                  />
                  ヘソ／センターマークを表示
                </label>
                <div style={{ fontSize: 9, color: "#94a3b8", marginBottom: 4 }}>
                  マークを選んでドラッグ移動。端の黄色い点でサイズ変更（正円／楕円は下で切替）
                </div>
                {stageAreaSettingsDraft.stageHesoVisible ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 8 }}>
                    {stageAreaSettingsDraft.stageCenterMarks.map((mk, idx) => (
                      <div
                        key={mk.id}
                        style={{
                          padding: "5px 6px",
                          borderRadius: 6,
                          border: "1px solid rgba(148,163,184,0.35)",
                          background: "rgba(148,163,184,0.06)",
                        }}
                      >
                        <div style={{ display: "flex", gap: 4, marginBottom: 3, alignItems: "center" }}>
                          <input
                            type="text"
                            disabled={project.viewMode === "view"}
                            value={mk.label ?? ""}
                            placeholder={idx === 0 ? "ヘソ" : `マーク ${idx + 1}`}
                            onChange={(e) =>
                              setStageAreaSettingsDraft((d) => ({
                                ...d,
                                stageCenterMarks: d.stageCenterMarks.map((x) =>
                                  x.id === mk.id
                                    ? {
                                        ...x,
                                        label: e.target.value.slice(0, 48),
                                      }
                                    : x
                                ),
                              }))
                            }
                            style={{
                              flex: 1,
                              minWidth: 0,
                              padding: "2px 6px",
                              borderRadius: 4,
                              border: "1px solid #334155",
                              background: "#0f172a",
                              color: "#e2e8f0",
                              fontSize: 11,
                            }}
                          />
                          <button
                            type="button"
                            disabled={
                              project.viewMode === "view" ||
                              stageAreaSettingsDraft.stageCenterMarks.length <= 1
                            }
                            onClick={() =>
                              setStageAreaSettingsDraft((d) => {
                                const next = d.stageCenterMarks.filter(
                                  (x) => x.id !== mk.id
                                );
                                return {
                                  ...d,
                                  stageCenterMarks: next,
                                  stageHesoVisible: next.length > 0,
                                };
                              })
                            }
                            style={{
                              flexShrink: 0,
                              padding: "2px 6px",
                              borderRadius: 4,
                              border: "1px solid #475569",
                              background: "transparent",
                              color: "#94a3b8",
                              fontSize: 10,
                              cursor:
                                project.viewMode === "view" ||
                                stageAreaSettingsDraft.stageCenterMarks.length <= 1
                                  ? "not-allowed"
                                  : "pointer",
                              opacity:
                                stageAreaSettingsDraft.stageCenterMarks.length <= 1
                                  ? 0.4
                                  : 1,
                            }}
                          >
                            削除
                          </button>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            gap: 4,
                            marginBottom: 4,
                            flexWrap: "wrap",
                          }}
                        >
                          {(
                            [
                              { value: "circle" as const, label: "正円" },
                              { value: "ellipse" as const, label: "楕円" },
                            ] as const
                          ).map(({ value, label }) => {
                            const active =
                              (mk.shape === "ellipse" ? "ellipse" : "circle") ===
                              value;
                            return (
                              <button
                                key={value}
                                type="button"
                                disabled={project.viewMode === "view"}
                                onClick={() =>
                                  setStageAreaSettingsDraft((d) => ({
                                    ...d,
                                    stageCenterMarks: d.stageCenterMarks.map(
                                      (x) => {
                                        if (x.id !== mk.id) return x;
                                        if (value === "circle") {
                                          return {
                                            ...x,
                                            shape: "circle",
                                            ryPct: undefined,
                                          };
                                        }
                                        const rx =
                                          typeof x.rxPct === "number"
                                            ? x.rxPct
                                            : 2.5;
                                        return {
                                          ...x,
                                          shape: "ellipse",
                                          ryPct:
                                            typeof x.ryPct === "number"
                                              ? x.ryPct
                                              : Math.round(rx * 0.72 * 10) / 10,
                                        };
                                      }
                                    ),
                                  }))
                                }
                                style={{
                                  padding: "2px 8px",
                                  borderRadius: 4,
                                  border: active
                                    ? "1px solid rgba(250,204,21,0.7)"
                                    : "1px solid #334155",
                                  background: active
                                    ? "rgba(250,204,21,0.15)"
                                    : "#0f172a",
                                  color: active ? "#fde68a" : "#94a3b8",
                                  fontSize: 10,
                                  cursor:
                                    project.viewMode === "view"
                                      ? "not-allowed"
                                      : "pointer",
                                }}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns:
                              mk.shape === "ellipse" ? "1fr 1fr" : "1fr",
                            gap: 4,
                            marginBottom: 3,
                          }}
                        >
                          <label
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 2,
                              fontSize: 9,
                              color: "#94a3b8",
                            }}
                          >
                            {mk.shape === "ellipse" ? "横半径 %" : "半径 %"}
                            <input
                              type="number"
                              min={0.5}
                              max={40}
                              step={0.5}
                              disabled={project.viewMode === "view"}
                              value={
                                typeof mk.rxPct === "number" ? mk.rxPct : 2.5
                              }
                              onChange={(e) => {
                                const n = parseFloat(e.target.value);
                                if (!Number.isFinite(n)) return;
                                setStageAreaSettingsDraft((d) => ({
                                  ...d,
                                  stageCenterMarks: d.stageCenterMarks.map(
                                    (x) =>
                                      x.id === mk.id
                                        ? {
                                            ...x,
                                            rxPct: Math.max(
                                              0.5,
                                              Math.min(40, Math.round(n * 10) / 10)
                                            ),
                                          }
                                        : x
                                  ),
                                }));
                              }}
                              style={{
                                padding: "2px 6px",
                                borderRadius: 4,
                                border: "1px solid #334155",
                                background: "#0f172a",
                                color: "#e2e8f0",
                                fontSize: 11,
                              }}
                            />
                          </label>
                          {mk.shape === "ellipse" ? (
                            <label
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: 2,
                                fontSize: 9,
                                color: "#94a3b8",
                              }}
                            >
                              縦半径 %
                              <input
                                type="number"
                                min={0.5}
                                max={40}
                                step={0.5}
                                disabled={project.viewMode === "view"}
                                value={
                                  typeof mk.ryPct === "number"
                                    ? mk.ryPct
                                    : Math.round(
                                        (typeof mk.rxPct === "number"
                                          ? mk.rxPct
                                          : 2.5) *
                                          0.72 *
                                          10
                                      ) / 10
                                }
                                onChange={(e) => {
                                  const n = parseFloat(e.target.value);
                                  if (!Number.isFinite(n)) return;
                                  setStageAreaSettingsDraft((d) => ({
                                    ...d,
                                    stageCenterMarks: d.stageCenterMarks.map(
                                      (x) =>
                                        x.id === mk.id
                                          ? {
                                              ...x,
                                              shape: "ellipse",
                                              ryPct: Math.max(
                                                0.5,
                                                Math.min(
                                                  40,
                                                  Math.round(n * 10) / 10
                                                )
                                              ),
                                            }
                                          : x
                                    ),
                                  }));
                                }}
                                style={{
                                  padding: "2px 6px",
                                  borderRadius: 4,
                                  border: "1px solid #334155",
                                  background: "#0f172a",
                                  color: "#e2e8f0",
                                  fontSize: 11,
                                }}
                              />
                            </label>
                          ) : null}
                        </div>
                        <div style={{ fontSize: 9, color: "#64748b" }}>
                          位置 {mk.xPct.toFixed(1)}% × {mk.yPct.toFixed(1)}% ·
                          ステージ上でドラッグ／端の点でサイズ
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      disabled={
                        project.viewMode === "view" ||
                        stageAreaSettingsDraft.stageCenterMarks.length >= 24
                      }
                      onClick={() =>
                        setStageAreaSettingsDraft((d) => {
                          const pos = nextCenterMarkOffset(d.stageCenterMarks);
                          return {
                            ...d,
                            stageHesoVisible: true,
                            stageCenterMarks: [
                              ...d.stageCenterMarks,
                              createDefaultCenterMark(
                                pos.xPct,
                                pos.yPct,
                                `マーク ${d.stageCenterMarks.length + 1}`
                              ),
                            ],
                          };
                        })
                      }
                      style={{
                        alignSelf: "flex-start",
                        padding: "3px 8px",
                        borderRadius: 4,
                        border: "1px solid #475569",
                        background: "rgba(51,65,85,0.4)",
                        color: "#e2e8f0",
                        fontSize: 10,
                        cursor:
                          project.viewMode === "view" ? "not-allowed" : "pointer",
                      }}
                    >
                      ＋ マークを追加
                    </button>
                  </div>
                ) : null}

                <div style={{ fontSize: 9, color: "#94a3b8", marginBottom: 2 }}>
                  そで幕 <span style={{ color: "#64748b" }}>（基準＝舞台端。内側の点＝舞台へ／外側の点＝そで奥）</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {stageAreaSettingsDraft.stageSleeves.map((sl, idx) => (
                    <div
                      key={sl.id}
                      style={{
                        padding: "5px 6px",
                        borderRadius: 6,
                        border: "1px solid rgba(251,113,133,0.3)",
                        background: "rgba(251,113,133,0.05)",
                      }}
                    >
                      <div style={{ display: "flex", gap: 4, marginBottom: 3, alignItems: "center" }}>
                        <input
                          type="text"
                          disabled={project.viewMode === "view"}
                          value={sl.label}
                          placeholder={`そで幕 ${idx + 1}`}
                          onChange={(e) =>
                            setStageAreaSettingsDraft((d) => ({
                              ...d,
                              stageSleeves: d.stageSleeves.map((x) =>
                                x.id === sl.id ? { ...x, label: e.target.value } : x
                              ),
                            }))
                          }
                          style={{
                            flex: 1,
                            minWidth: 0,
                            padding: "2px 6px",
                            borderRadius: 4,
                            border: "1px solid #334155",
                            background: "#0f172a",
                            color: "#e2e8f0",
                            fontSize: 11,
                          }}
                        />
                        <button
                          type="button"
                          disabled={project.viewMode === "view"}
                          onClick={() =>
                            setStageAreaSettingsDraft((d) => ({
                              ...d,
                              stageSleeves: d.stageSleeves.filter((x) => x.id !== sl.id),
                            }))
                          }
                          style={{
                            ...btnSecondary,
                            padding: "2px 6px",
                            fontSize: 10,
                          }}
                          title="削除"
                        >
                          ×
                        </button>
                      </div>
                      <div style={{ fontSize: 9, color: "#94a3b8", marginBottom: 3 }}>
                        前からの位置
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 3, marginBottom: 6 }}>
                        <select
                          disabled={project.viewMode === "view"}
                          value={sl.depth.m}
                          onChange={(e) =>
                            setStageAreaSettingsDraft((d) => ({
                              ...d,
                              stageSleeves: d.stageSleeves.map((x) =>
                                x.id === sl.id
                                  ? { ...x, depth: { ...x.depth, m: e.target.value } }
                                  : x
                              ),
                            }))
                          }
                          style={{
                            width: 48,
                            padding: "4px 2px",
                            borderRadius: 6,
                            border: "1px solid #334155",
                            background: "#0f172a",
                            color: "#e2e8f0",
                            fontSize: 11,
                          }}
                        >
                          <option value="">-</option>
                          {Array.from({ length: 40 }, (_, i) => i).map((v) => (
                            <option key={v} value={String(v)}>
                              {v}
                            </option>
                          ))}
                        </select>
                        <span style={{ fontSize: 10, color: "#64748b" }}>m</span>
                        <select
                          disabled={project.viewMode === "view"}
                          value={sl.depth.cm || "0"}
                          onChange={(e) =>
                            setStageAreaSettingsDraft((d) => ({
                              ...d,
                              stageSleeves: d.stageSleeves.map((x) =>
                                x.id === sl.id
                                  ? { ...x, depth: { ...x.depth, cm: e.target.value } }
                                  : x
                              ),
                            }))
                          }
                          style={{
                            width: 48,
                            padding: "4px 2px",
                            borderRadius: 6,
                            border: "1px solid #334155",
                            background: "#0f172a",
                            color: "#e2e8f0",
                            fontSize: 11,
                          }}
                        >
                          {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95].map(
                            (v) => (
                              <option key={v} value={String(v)}>
                                {v}
                              </option>
                            )
                          )}
                        </select>
                        <span style={{ fontSize: 10, color: "#64748b" }}>cm</span>
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: 6,
                        }}
                      >
                        <label style={{ fontSize: 9, color: "#94a3b8" }}>
                          左右
                          <select
                            disabled={project.viewMode === "view"}
                            value={sl.side}
                            onChange={(e) =>
                              setStageAreaSettingsDraft((d) => ({
                                ...d,
                                stageSleeves: d.stageSleeves.map((x) =>
                                  x.id === sl.id
                                    ? {
                                        ...x,
                                        side: e.target.value as "both" | "left" | "right",
                                      }
                                    : x
                                ),
                              }))
                            }
                            style={{
                              display: "block",
                              width: "100%",
                              marginTop: 3,
                              padding: "4px 6px",
                              borderRadius: 6,
                              border: "1px solid #334155",
                              background: "#0f172a",
                              color: "#e2e8f0",
                              fontSize: 11,
                            }}
                          >
                            <option value="both">左右</option>
                            <option value="left">下手のみ</option>
                            <option value="right">上手のみ</option>
                          </select>
                        </label>
                        <label style={{ fontSize: 9, color: "#94a3b8" }}>
                          舞台端→内側
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 3,
                              marginTop: 3,
                            }}
                          >
                            <select
                              disabled={project.viewMode === "view"}
                              value={sl.inset.m}
                              onChange={(e) =>
                                setStageAreaSettingsDraft((d) => ({
                                  ...d,
                                  stageSleeves: d.stageSleeves.map((x) =>
                                    x.id === sl.id
                                      ? { ...x, inset: { ...x.inset, m: e.target.value } }
                                      : x
                                  ),
                                }))
                              }
                              style={{
                                width: 40,
                                padding: "4px 2px",
                                borderRadius: 6,
                                border: "1px solid #334155",
                                background: "#0f172a",
                                color: "#e2e8f0",
                                fontSize: 11,
                              }}
                            >
                              <option value="">-</option>
                              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((v) => (
                                <option key={v} value={String(v)}>
                                  {v}
                                </option>
                              ))}
                            </select>
                            <span style={{ fontSize: 9, color: "#64748b" }}>m</span>
                            <select
                              disabled={project.viewMode === "view"}
                              value={sl.inset.cm || "0"}
                              onChange={(e) =>
                                setStageAreaSettingsDraft((d) => ({
                                  ...d,
                                  stageSleeves: d.stageSleeves.map((x) =>
                                    x.id === sl.id
                                      ? { ...x, inset: { ...x.inset, cm: e.target.value } }
                                      : x
                                  ),
                                }))
                              }
                              style={{
                                width: 40,
                                padding: "4px 2px",
                                borderRadius: 6,
                                border: "1px solid #334155",
                                background: "#0f172a",
                                color: "#e2e8f0",
                                fontSize: 11,
                              }}
                            >
                              {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90].map(
                                (v) => (
                                  <option key={v} value={String(v)}>
                                    {v}
                                  </option>
                                )
                              )}
                            </select>
                            <span style={{ fontSize: 9, color: "#64748b" }}>cm</span>
                          </div>
                        </label>
                      </div>
                      {(() => {
                        const sideMm =
                          parseMeterCmDraftToMm(stageAreaSettingsDraft.side) ?? 0;
                        if (sideMm <= 0) return null;
                        const wingDraft =
                          sl.wingExtentMm == null
                            ? null
                            : mmToMeterCmDraft(sl.wingExtentMm);
                        return (
                          <label
                            style={{
                              display: "block",
                              fontSize: 9,
                              color: "#94a3b8",
                              marginTop: 6,
                            }}
                          >
                            舞台端→そで奥（0＝端ぴったり／空＝サイド全幅）
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 3,
                                marginTop: 3,
                              }}
                            >
                              <select
                                disabled={project.viewMode === "view"}
                                value={
                                  wingDraft == null ? "" : wingDraft.m || "0"
                                }
                                onChange={(e) => {
                                  const m = e.target.value;
                                  setStageAreaSettingsDraft((d) => ({
                                    ...d,
                                    stageSleeves: d.stageSleeves.map((x) => {
                                      if (x.id !== sl.id) return x;
                                      if (m === "") {
                                        return { ...x, wingExtentMm: null };
                                      }
                                      const cm = Number(
                                        wingDraft?.cm || "0"
                                      );
                                      const mm = Math.max(
                                        0,
                                        Math.min(
                                          sideMm,
                                          Math.round(
                                            Number(m) * 1000 + cm * 10
                                          )
                                        )
                                      );
                                      return { ...x, wingExtentMm: mm };
                                    }),
                                  }));
                                }}
                                style={{
                                  width: 40,
                                  padding: "4px 2px",
                                  borderRadius: 6,
                                  border: "1px solid #334155",
                                  background: "#0f172a",
                                  color: "#e2e8f0",
                                  fontSize: 11,
                                }}
                              >
                                <option value="">全</option>
                                {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((v) => (
                                  <option key={v} value={String(v)}>
                                    {v}
                                  </option>
                                ))}
                              </select>
                              <span style={{ fontSize: 9, color: "#64748b" }}>
                                m
                              </span>
                              <select
                                disabled={
                                  project.viewMode === "view" ||
                                  wingDraft == null
                                }
                                value={wingDraft?.cm || "0"}
                                onChange={(e) => {
                                  const cm = e.target.value;
                                  setStageAreaSettingsDraft((d) => ({
                                    ...d,
                                    stageSleeves: d.stageSleeves.map((x) => {
                                      if (x.id !== sl.id) return x;
                                      const m = Number(wingDraft?.m || "0");
                                      const mm = Math.max(
                                        0,
                                        Math.min(
                                          sideMm,
                                          Math.round(m * 1000 + Number(cm) * 10)
                                        )
                                      );
                                      return { ...x, wingExtentMm: mm };
                                    }),
                                  }));
                                }}
                                style={{
                                  width: 40,
                                  padding: "4px 2px",
                                  borderRadius: 6,
                                  border: "1px solid #334155",
                                  background: "#0f172a",
                                  color: "#e2e8f0",
                                  fontSize: 11,
                                }}
                              >
                                {[
                                  0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55,
                                  60, 75, 90,
                                ].map((v) => (
                                  <option key={v} value={String(v)}>
                                    {v}
                                  </option>
                                ))}
                              </select>
                              <span style={{ fontSize: 9, color: "#64748b" }}>
                                cm
                              </span>
                            </div>
                          </label>
                        );
                      })()}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={
                    project.viewMode === "view" ||
                    stageAreaSettingsDraft.stageSleeves.length >= 24
                  }
                  onClick={() =>
                    setStageAreaSettingsDraft((d) => ({
                      ...d,
                      stageSleeves: [
                        ...d.stageSleeves,
                        createEmptySleeveDraft(d.stageSleeves.length + 1),
                      ],
                    }))
                  }
                  style={{
                    ...btnSecondary,
                    marginTop: 4,
                    width: "100%",
                    padding: "5px 8px",
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                >
                  ＋ そで幕を追加
                </button>
              </div>
            </div>

            {/* ── CARD C: プリセット・共有 ── */}
            <div style={{ ...STAGE_AREA_SHEET_SECTION }}>
              <div style={{ fontSize: 9, fontWeight: 700, color: "rgba(129,140,248,0.8)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4, display: "flex", alignItems: "center", gap: 6 }}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
                プリセット・共有
              </div>

              <StageAreaPresetBlock
                disabled={project.viewMode === "view"}
                stageAreaPresetSelectNonce={stageAreaPresetSelectNonce}
                stageAreaPresetList={stageAreaPresetList}
                onChangeDraft={setStageAreaSettingsDraft}
                onBumpPresetNonce={() => setStageAreaPresetSelectNonce((n) => n + 1)}
                onSavePreset={() => {
                  if (project.viewMode === "view") return;
                  const d = stageAreaSettingsDraftRef.current;
                  const dims = stagePresetPayloadFromAreaDraft(d);
                  const defaultName = t("editor.layout.savePresetDefaultName", { n: stageAreaPresetList.length + 1 });
                  const name = window.prompt(t("editor.layout.savePresetPrompt"), defaultName);
                  if (name === null) return;
                  const result = saveStagePreset(name.trim() || defaultName, dims);
                  if (!result.ok) { window.alert(result.message); return; }
                  setStageAreaPresetList(listStagePresets());
                }}
                onDeletePreset={(id) => {
                  if (project.viewMode === "view") return;
                  deleteStagePreset(id);
                  setStageAreaPresetList(listStagePresets());
                }}
              />


            </div>

            {/* ── 決定・取消 ── */}
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button"
                disabled={project.viewMode === "view"}
                onClick={() => closeStageAreaSettings("apply")}
                style={{
                  flex: 2, padding: "10px 14px", fontSize: 13, fontWeight: 700,
                  borderRadius: 10,
                  border: "1px solid rgba(129,140,248,0.5)",
                  background: project.viewMode === "view"
                    ? "rgba(30,41,59,0.5)"
                    : "linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #a855f7 100%)",
                  color: project.viewMode === "view" ? "rgba(71,85,105,0.7)" : "#fff",
                  cursor: project.viewMode === "view" ? "not-allowed" : "pointer",
                  boxShadow: project.viewMode === "view" ? "none" : "0 0 20px rgba(99,102,241,0.45), 0 2px 8px rgba(0,0,0,0.4)",
                  letterSpacing: "0.04em",
                  transition: "box-shadow 0.2s",
                }}
              >
                {t("editor.layout.confirmOk")}
              </button>
              <button type="button"
                onClick={() => closeStageAreaSettings("cancel")}
                style={{ ...btnSecondary, flex: 1, padding: "10px 10px", fontSize: 12, fontWeight: 600, borderRadius: 10 }}
              >
                取消
              </button>
            </div>
          </div>
        </StageAreaSettingsSheet>
      ) : null}

      {stageSettingsOpen ? (
        <EditorSideSheet
          open
          zIndex={60}
          width="min(520px, 46vw)"
          onClose={() => setStageSettingsOpen(false)}
          ariaLabelledBy="stage-settings-dialog-title"
        >
          <div style={{ padding: "16px 18px 18px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                marginBottom: "12px",
              }}
            >
              <h3
                id="stage-settings-dialog-title"
                style={{
                  margin: 0,
                  fontSize: "15px",
                  fontWeight: 600,
                  color: "#e2e8f0",
                }}
              >
                ステージ設定
              </h3>
              <button
                type="button"
                aria-label={t("editor.layout.close")}
                onClick={() => setStageSettingsOpen(false)}
                style={{
                  ...btnSecondary,
                  fontSize: "18px",
                  lineHeight: 1,
                  padding: "4px 12px",
                }}
              >
                ×
              </button>
            </div>
            <StageDimensionFields
              project={project}
              setProject={setProjectSafe}
              disabled={project.viewMode === "view"}
              compact={false}
              showHeading={false}
              embedded
              showAudienceEdge
              onCommit={() => setStageSettingsOpen(false)}
            />
          </div>
        </EditorSideSheet>
      ) : null}

      {shortcutsHelpOpen ? (
        <EditorSideSheet
          open
          zIndex={60}
          width="min(480px, 42vw)"
          onClose={() => setShortcutsHelpOpen(false)}
          ariaLabelledBy="shortcuts-dialog-title"
        >
          <div style={{ padding: "16px 18px 18px", maxHeight: "min(88vh, 560px)", overflow: "auto" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                marginBottom: "14px",
              }}
            >
              <h3
                id="shortcuts-dialog-title"
                style={{
                  margin: 0,
                  fontSize: "15px",
                  fontWeight: 600,
                  color: "#e2e8f0",
                }}
              >
                ショートカット
              </h3>
              <button
                type="button"
                aria-label={t("editor.layout.close")}
                onClick={() => setShortcutsHelpOpen(false)}
                style={{
                  ...btnSecondary,
                  fontSize: "18px",
                  lineHeight: 1,
                  padding: "4px 12px",
                }}
              >
                ×
              </button>
            </div>
            <ul
              style={{
                margin: 0,
                paddingLeft: "18px",
                color: "#cbd5e1",
                fontSize: "13px",
                lineHeight: 1.65,
              }}
            >
              <li>
                <strong style={{ color: "#e2e8f0" }}>Space</strong>{" "}
                再生／一時停止（タイムラインにフォーカス不要・入力欄以外）
              </li>
              <li>
                <strong style={{ color: "#e2e8f0" }}>⌘Z / Ctrl+Z</strong> 元に戻す ·{" "}
                <strong style={{ color: "#e2e8f0" }}>⌘⇧Z / Ctrl+⇧Z</strong> やり直し
              </li>
              <li>
                <strong style={{ color: "#e2e8f0" }}>⌘S / Ctrl+S</strong>{" "}
                クラウドに上書き保存（確認ダイアログなし）
              </li>
              <li>
                <strong style={{ color: "#e2e8f0" }}>Escape</strong>{" "}
                開いているダイアログを閉じる
              </li>
              <li>
                波形: マウスホイール（PC）または ± ボタン（スマホ）で表示範囲を拡大・縮小
              </li>
              <li>
                ステージ微調整: 選択中のダンサーは
                <strong style={{ color: "#e2e8f0" }}>矢印ボタン</strong>
                （スマホ）または Alt+矢印キーで少しずつ動かせます。
                <strong style={{ color: "#e2e8f0" }}>Shift+ドラッグ</strong>{" "}
                は整列ガイドへの吸着を止めます
              </li>
              <li>
                スマホ操作: ステージは
                <strong style={{ color: "#e2e8f0" }}>長押しでメニュー</strong>
                、波形は
                <strong style={{ color: "#e2e8f0" }}>ダブルタップでキュー追加・長押しでメニュー</strong>
                、ピンチでステージ拡大
              </li>
              <li>
                <strong style={{ color: "#e2e8f0" }}>⌘D / Ctrl+D</strong>{" "}
                ステージで選択中のメンバーを複製（名簿紐付けは外れます）
              </li>
              <li>
                ドラッグ移動中、<strong style={{ color: "#e2e8f0" }}>移動前の位置</strong>
                を薄い印で重ね表示します（指を離すと消えます）
              </li>
              <li>
                <strong style={{ color: "#e2e8f0" }}>← / →</strong>{" "}
                再生中は5秒戻す／進む。停止中は選択中キューの前／次へ移動
              </li>
              <li>
                <strong style={{ color: "#e2e8f0" }}>Alt+矢印</strong>{" "}
                で選択ダンサーを微移動（<strong style={{ color: "#e2e8f0" }}>Shift+Alt</strong>{" "}
                でさらに細かく）
              </li>
              <li>
                <strong style={{ color: "#e2e8f0" }}>再生中にステージ</strong>{" "}
                のダンサー以外をクリック → 再生停止（先頭付近へ）
              </li>
              <li>
                大道具: ツールバー「大道具」から追加。モーダルで{" "}
                <strong style={{ color: "#e2e8f0" }}>編集画面全体に配置</strong>を選ぶとタイムライン周りにも置けます。
                選択中は青い丸ハンドルで回転（Shift で15°刻み）。右クリックで床／画面の切替や削除。
              </li>
              <li>
                タイムライン: 波形で <strong style={{ color: "#e2e8f0" }}>⌘／Ctrl+クリック</strong>{" "}
                でキュー複数選択、<strong style={{ color: "#e2e8f0" }}>Delete</strong>{" "}
                で一括削除（Undo 可）
              </li>
              <li>
                タイムライン: 波形上のキューを{" "}
                <strong style={{ color: "#e2e8f0" }}>右クリック</strong>
                →「複製する」「立ち位置リストに追加」は{" "}
                <strong style={{ color: "#e2e8f0" }}>はい</strong>／
                <strong style={{ color: "#e2e8f0" }}>いいえ</strong>で確定。「削除」はその場でキューを削除（Undo 可）
              </li>
              <li>
                タイムライン: 動画ファイルから <strong style={{ color: "#e2e8f0" }}>音声抽出</strong>（再生時間ぶんかかります）
                ・波形の <strong style={{ color: "#e2e8f0" }}>振幅 ±</strong> / 枠の下辺ドラッグで波形の高さ
              </li>
              <li>
                ステージ: <strong style={{ color: "#e2e8f0" }}>Alt+クリック</strong>（ダンサー印）で重なった印を手前から順に切替
              </li>
            </ul>
          </div>
        </EditorSideSheet>
      ) : null}

      <SetPiecePickerModal
        open={setPiecePickerOpen}
        onClose={() => setSetPiecePickerOpen(false)}
        onConfirm={confirmAddSetPiece}
        disabled={project.viewMode === "view"}
      />

      <StageShapePicker
        open={stageShapePickerOpen}
        currentShape={project.stageShape}
        legacyHanamichi={{
          enabled: project.hanamichiEnabled ?? false,
          depthPct: project.hanamichiDepthPct ?? 14,
        }}
        disabled={project.viewMode === "view"}
        onClose={() => setStageShapePickerOpen(false)}
        onConfirm={(shape) => {
          setProjectSafe((p) =>
            stripFormationStageSnapshots({
              ...p,
              /** 新しい形を選んだときは旧仕様の花道フラグはオフに統一 */
              hanamichiEnabled: false,
              stageShape: shape,
            })
          );
          setStageShapePickerOpen(false);
        }}
      />

      {cloudSaveDialogOpen && me && project ? (
        <div
          role="presentation"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 85,
            background: "rgba(2, 6, 23, 0.72)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "max(16px, env(safe-area-inset-top))",
            boxSizing: "border-box",
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCloudSaveDialogOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cloud-save-dialog-title"
            style={{
              ...panelCard,
              maxWidth: 440,
              width: "100%",
              padding: "20px 22px 22px",
              boxSizing: "border-box",
            }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <h2
              id="cloud-save-dialog-title"
              style={{
                margin: "0 0 12px",
                fontSize: "17px",
                fontWeight: 700,
                color: "#f1f5f9",
              }}
            >
              {t("editor.cloudSaveTitle")}
            </h2>
            <p
              style={{
                margin: "0 0 20px",
                fontSize: "13px",
                lineHeight: 1.6,
                color: "#94a3b8",
              }}
            >
              {serverId != null
                ? t("editor.cloudSaveBodyOverwrite")
                : t("editor.cloudSaveBodyNew")}
            </p>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                justifyContent: "flex-end",
              }}
            >
              <button
                type="button"
                style={{ ...btnSecondary, padding: "8px 16px", fontSize: "13px" }}
                disabled={saving}
                onClick={() => setCloudSaveDialogOpen(false)}
              >
                {t("editor.cloudSaveNo")}
              </button>
              <button
                type="button"
                style={{ ...btnAccent, padding: "8px 16px", fontSize: "13px" }}
                disabled={saving}
                onClick={() => void performCloudSave()}
              >
                {saving ? t("editor.saving") : t("editor.cloudSaveYes")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {exportDialogEl}
      {memberDeletePending ? (
        <MemberDeleteScopeDialog
          memberLabel={memberDeletePending.label}
          count={memberDeletePending.dancerIds.length}
          onCancel={() => setMemberDeletePending(null)}
          onChoose={(scope) => {
            const pending = memberDeletePending;
            setProjectSafe((p) =>
              removeMembersFromStage(p, {
                formationId: pending.formationId,
                cueId: pending.cueId,
                dancerIds: pending.dancerIds,
                scope,
              })
            );
            setStagePreviewDancers?.(null);
            setRosterCheckedIds(new Set());
            setMemberDeletePending(null);
          }}
        />
      ) : null}
      {!choreoPublicView && project ? (
        <VideoExportSheet
          open={videoExportOpen}
          onClose={closeVideoExport}
          project={project}
          durationSec={duration}
          fileName={
            (typeof projectName === "string" && projectName.trim()) ||
            "formation"
          }
        />
      ) : null}
      {flowLibraryDialogEl}
      {addCueDialogEl}
      {photoParseDialogEl}
      {formationBoxManagerDialogEl}
      {formationPresetPickerSheetEl}

      {rosterImportSheetEl}

      {aiSuggestOpen && project ? (
        <AiSuggestDialog
          project={project}
          setProject={setProjectSafe}
          peaks={getWavePeaksSnapshot()}
          durationSec={duration}
          onClose={() => setAiSuggestOpen(false)}
          onStagePreviewChange={setStagePreviewDancers}
        />
      ) : null}

      {!choreoPublicView ? (
        <EditorSideSheet
          open={shareLinksOpen}
          onClose={() => setShareLinksOpen(false)}
          zIndex={75}
          width="min(420px, 94vw)"
          ariaLabelledBy="share-links-panel-title"
          sheetId="share-links"
          panelStyle={{
            background: "#060606",
            borderLeft: "1px solid rgba(212, 175, 55, 0.22)",
            boxShadow:
              "-18px 0 50px rgba(0, 0, 0, 0.55), inset 1px 0 0 rgba(212, 175, 55, 0.08)",
          }}
        >
          <ShareLinksSheetContent
            open={shareLinksOpen}
            collabUrl={shareLinksUrls.collab}
            viewUrl={shareLinksUrls.view}
            hasServerId={serverId != null}
            serverId={serverId}
            pieceTitle={
              project?.pieceTitle?.trim() ||
              projectName.trim() ||
              ""
            }
            project={project ?? null}
            projectName={typeof projectName === "string" ? projectName : ""}
            canCapture2d={stageView === "2d"}
            onClose={() => setShareLinksOpen(false)}
          />
        </EditorSideSheet>
      ) : null}

      {choreoPublicView && project ? (
        <ChoreoViewerMemberSheet
          open={choreoMemberSheetOpen}
          entries={getViewRosterEntries(project)}
          onClose={() => setChoreoMemberSheetOpen(false)}
          onPick={(p) => {
            applyChoreoStudentPick(p);
            setChoreoMemberSheetOpen(false);
          }}
        />
      ) : null}

      {!choreoPublicView && project ? (
        <EditorSideSheet
          open={editorViewerSheetOpen}
          onClose={() => setEditorViewerSheetOpen(false)}
          zIndex={88}
          width="min(400px, 92vw)"
        >
          <div
            style={{
              padding: "8px 16px 0",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <h3
              style={{
                margin: 0,
                fontSize: 16,
                fontWeight: 700,
                color: "#e2e8f0",
              }}
            >
              閲覧プレビュー
            </h3>
            <button
              type="button"
              aria-label={t("editor.layout.close")}
              onClick={() => setEditorViewerSheetOpen(false)}
              style={{
                ...btnSecondary,
                fontSize: 18,
                lineHeight: 1,
                padding: "4px 12px",
              }}
            >
              ×
            </button>
          </div>
          <div style={{ padding: "0 16px 20px" }}>
            <ViewerModeSheetContent
              variant="editor"
              pieceTitle={project.pieceTitle}
              entries={getViewRosterEntries(project)}
              canCapture2d={stageView === "2d"}
              onPick={(p) => {
                setEditorViewerPreviewPick(p);
                setEditorViewerSheetOpen(false);
              }}
              onClearEditorPreview={() => setEditorViewerPreviewPick(null)}
            />
          </div>
        </EditorSideSheet>
      ) : null}

      {/* ─── 床テキスト編集サイドシート（wideEditorLayout + showTopWaveDock 時） ─── */}
      {showTopWaveDock && !choreoPublicView ? (
        <EditorSideSheet
          open={floorTextSideSheetOpen}
          onClose={() => {
            setFloorTextPlaceSession(null);
            setFloorTextSideSheetOpen(false);
            setFloorTextPreferredTab?.(null);
            setFloorMarkupTool(null);
          }}
          zIndex={75}
          width="min(360px, 94vw)"
          ariaLabelledBy="floor-text-sheet-title"
        >
          <div ref={attachTextPanelPortalEl} style={{ display: "none" }} />
          <FloorTextSideSheetContent
            open={floorTextSideSheetOpen}
            floorTextPlaceSession={floorTextPlaceSession}
            setFloorTextPlaceSession={setFloorTextPlaceSession}
            commitFloorTextPlace={commitFloorTextPlace}
            onClose={() => {
              setFloorTextPlaceSession(null);
              setFloorTextSideSheetOpen(false);
              setFloorTextPreferredTab?.(null);
              setFloorMarkupTool(null);
            }}
            onCancel={() => {
              setFloorTextPlaceSession(null);
              setFloorTextSideSheetOpen(false);
              setFloorTextPreferredTab?.(null);
              setFloorMarkupTool(null);
            }}
            onCommitted={() => {
              setFloorTextPlaceSession(null);
              setFloorTextSideSheetOpen(false);
              setFloorTextPreferredTab?.(null);
            }}
            t={t}
            project={project}
            setProject={setProjectSafe}
            currentTimeSec={currentTime}
            viewOnly={project?.viewMode === "view"}
            selectedCueId={
              typeof selectedCueId === "string" ? selectedCueId : null
            }
            selectedLightId={
              typeof selectedStageLightId === "string"
                ? selectedStageLightId
                : null
            }
            onSelectLightId={setSelectedStageLightId}
            preferredTab={floorTextPreferredTab ?? null}
            floorMarkupTool={floorMarkupTool}
            setFloorMarkupTool={setFloorMarkupTool}
            floorLineScope={floorLineScope ?? "formation"}
            setFloorLineScope={setFloorLineScope}
          />
        </EditorSideSheet>
      ) : null}

      {project ? (
        <LightingPlanMode
          project={project as ChoreographyProjectJson}
          setProject={
            setProjectSafe as Dispatch<SetStateAction<ChoreographyProjectJson>>
          }
          readOnly={(project as ChoreographyProjectJson).viewMode === "view"}
        />
      ) : null}

      {choreoPublicView && choreoStudentPick ? (
        <>
          <ChoreoViewerViralCta
            variant="viewer"
            landscape={Boolean(publicViewTightHeight)}
          />
          <ChoreoViewerControlBars
            project={project}
            timelineRef={timelineRef}
            choreoStudentPick={choreoStudentPick}
            rosterMemberCount={viewerRosterMemberCount}
            selectedCueId={selectedCueId}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            landscapeMode={publicViewTightHeight}
            fileName={projectName}
            onOpenMemberSheet={() => setChoreoMemberSheetOpen(true)}
            onPickViewerAll={onPickViewerAll}
            onPickViewerIndividual={onPickViewerIndividual}
            onCuePrev={onViewerCuePrev}
            onCueNext={onViewerCueNext}
            onInsetsChange={onViewerChromeInsetsChange}
            onBeforeTransport={() => {
              if (!playbackEngine.getMediaSourceUrl()) {
                reloadViewerAudio();
              }
            }}
            onPlaybackRateChange={(rate) => {
              setProjectSafe((p) => ({ ...p, playbackRate: rate }));
            }}
          />
          <ChoreoViewerBottomBar
            project={project}
            isPlaying={isPlaying}
            tightHeight={publicViewTightHeight}
            onBarHeightChange={onViewerBarHeightChange}
          />
        </>
      ) : null}
    </>
  );
}
