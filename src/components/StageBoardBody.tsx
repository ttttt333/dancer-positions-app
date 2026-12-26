import type {
  CSSProperties,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal, flushSync } from "react-dom";
import type {
  ChoreographyProjectJson,
  DancerSpot,
  FloorTextPlaceSession,
  SetPiece,
  StageFloorMarkup,
  StageFloorTextMarkup,
  StageLightFixture,
  StageLightKind,
} from "../types/choreography";
import {
  buildFloorLineMarkupFromPoints,
  isFloorLineInGlobalMarkup,
  mergeFloorLineMarkupsForDisplay,
} from "../lib/floorLineMarkup";
import { useStageBoardController } from "../hooks/useStageBoardController";
import { useStageBoardStageResize } from "../hooks/useStageBoardStageResize";
import { useStageBoardLayoutAfterDraft } from "../hooks/useStageBoardLayoutAfterDraft";
import { useSetPieceBlockElements } from "../hooks/useSetPieceBlockElements";
import { useStageDancerMarkerElements } from "../hooks/useStageDancerMarkerElements";
import type {
  BuildStageBoardExportColumnInput,
  StageBoardBodyOverlaysProps,
  StageBoardBodyProps,
  StageBoardLayoutSlots,
} from "./stageBoardTypes";
import {
  audienceRotationDeg,
  MARKER_DIAMETER_PX_MAX as MARKER_PX_MAX,
  MARKER_DIAMETER_PX_MIN as MARKER_PX_MIN,
} from "../lib/projectDefaults";
import {
  DANCER_STAGE_POSITION_PCT_HI,
  DANCER_STAGE_POSITION_PCT_LO,
  equalizeXPctByStartCenterDistanceSlot,
  nudgeXPctForAltArrow,
  nudgeYPctForAltArrow,
  resolveStageArrowNudgeKey,
  snapXPctToCenterDistanceMmGrid,
} from "../lib/dancerSpacing";
import { resolveAlignmentGuidesWithSnap } from "../lib/stageAlignmentGuides";
import {
  isStageHalfTurn,
  screenDeltaPctToStageDelta,
  screenPctToStagePct,
  stagePctToScreenPct,
} from "../lib/stageRotationCoordinates";
import { computeMarkerResizeDraftSizes } from "../lib/stageMarkerSizing";
import {
  applyDancerFieldOverridesToFormations,
  type DancerSizeApplyScope,
} from "../lib/applyDancerSizeOverrides";
import {
  clampNameBelowFontPx,
  computeNameBelowFontResizeDraftSizes,
  defaultNameBelowFontPx,
  dancerNameBelowLabelOffsetPx,
  effectiveNameBelowFontPx,
  stableDancerMarkerPxForNameFont,
} from "../lib/stageNameBelowFontSizing";
import { computeViewerNameOverlapFitScale } from "../lib/viewerMarkerLabelFit";
import { resolveArrangeTargetIds, swapTwoDancerPositions } from "../lib/stageSelectionArrange";
import {
  buildSleeveCurtainMarksFromCurtains,
  normalizeStageSleeveCurtains,
} from "../lib/stageSleeveCurtains";
import { StageSleeveCurtainOverlay } from "./StageSleeveCurtainOverlay";
import { StageCenterMarkOverlay } from "./StageCenterMarkOverlay";
import { StageLightingOverlay } from "./StageLightingOverlay";
import {
  activeStageLightsAtTime,
  createDefaultStageLight,
  nextLightLabel,
  replaceCueLightsFromPreviousCue,
  replaceCueWithBasicStageLights,
  BASIC_STAGE_LIGHT_COLORS,
  STAGE_LIGHT_KIND_LABELS,
  STAGE_LIGHT_KINDS,
} from "../lib/stageLighting";
import {
  listLightingPresets,
  replaceLightsFromPresetDetailed,
  type LightingPresetItem,
} from "../lib/lightingPresets";
import { LightingPresetPickModal } from "./LightingPresetPickModal";
import { sortCuesByStart } from "../core/timelineController";
import { usePlaybackUiStore } from "../store/usePlaybackUiStore";
import { showAppToast } from "../store/appToastStore";
import { useI18n } from "../i18n/I18nContext";
import { removeDuplicatedDancers } from "../lib/undoDuplicate";
import {
  dancerClipboardLabel,
  pasteDancersIntoCue,
  previousCueOf,
  useDancerClipboardStore,
} from "../lib/dancerClipboard";
import { useStageLightsViewStore } from "../store/stageLightsViewStore";
import { playbackEngine } from "../core/playbackEngine";
import {
  alignSelectedDancers,
  distributeSelectedDancers,
  flipSelectedDancers,
} from "../lib/stageSelectionTransform";
import { gatherSelectedDancersToEdge } from "../lib/gatherDancers";
import {
  resolveStageEditMode,
  retainDancerIdsInFormation,
} from "../lib/stageEditMode";
import { cueNumberById } from "../lib/cueInterval";
import {
  getStageEditDockHost,
  requestStageEditRightPane,
  subscribeStageEditDockHost,
  subscribeStageDockSectionRequest,
} from "../lib/stageEditDockHost";
import {
  buildPrevCueCompareMarks,
  listTravelMatchCueOptions,
  resolvePreviousCueDancers,
  resolvePreviousCueOrdinal,
  resolveNextCueDancers,
  summarizePrevCueCompare,
} from "../lib/stagePrevCueCompare";
import {
  applyEffectivePositions,
  getEffectiveDancerPosition,
} from "../lib/stageEffectivePosition";
import {
  applyShapePositionsToDancers,
  type StageShapePresetId,
} from "../lib/stageShapeGenerator";
import { draftShapePreview, draftLayoutPresetPreview } from "../lib/stageShapePreviewSession";
import type { LayoutPresetId } from "../lib/formationLayouts";
import { draftPositionRotation } from "../lib/stagePositionRotation";
import {
  draftTidyPreview,
  type StageTidyAction,
} from "../lib/stageTidyActions";
import {
  generateDepthSwapPreview,
  inspectFormationDepthSwap,
  layoutDepthGroupMarksOnStage,
  mapDancerDepthGroupMarks,
} from "../lib/stageDepthPreview";
import type { DancerQuickEditApply } from "./DancerQuickEditDialog";
import {
  StageSizeApplyScopeDialog,
  type StageSizeApplyKind,
} from "./StageSizeApplyScopeDialog";
import {
  FloorTextMarkupBlock,
  type FloorTextDraftPayload,
  type FloorTextResizeDragPayload,
  type FloorTextTapOrDragPayload,
  type FloorTextMultiDragPayload,
} from "./FloorTextMarkupBlock";
import { StageBoardContextMenuLayer } from "./StageBoardContextMenuLayer";
import type { StageBoardContextMenuState } from "./StageBoardContextMenuLayer";
import { StageDancerContextMenuSheet } from "./StageDancerContextMenuSheet";
import { StageBoardLayout } from "./StageBoardLayout";
import { StageBoardShell } from "./StageBoardShell";
import { StageBoardMainColumn } from "./StageBoardMainColumn";
import { StageDancerContextToolbar } from "./StageDancerContextToolbar";
import { StageBoardPreviewFormationBanner } from "./StageBoardPreviewFormationBanner";
import { StageBoardScreenOverlay } from "./StageBoardScreenOverlay";
import { StageBoardBodyOverlays } from "./StageBoardBodyOverlays";
import { ExportToast } from "./ExportToast";
import { useExportToast } from "../hooks/useExportToast";
import { StageBoardBulkColorToolbar } from "./StageBoardBulkColorToolbar";
import { StageBoardBulkToolbarSlot } from "./StageBoardBulkToolbarSlot";
import { StageBoardStageFrame } from "./StageBoardStageFrame";
import { StageMotionArrowsOverlay } from "./StageMotionArrowsOverlay";
import { StagePrevCueCompareOverlay } from "./StagePrevCueCompareOverlay";
import {
  applyDancerFigure3d,
  withDancerFigure3d,
  type DancerFigure3dApplyScope,
} from "../lib/applyDancerFigure3d";
import type { StageExportRootColumnProps } from "./StageExportRootColumn";
import type { FloorTextDraftShape } from "./FloorTextDraftEditorForm";
import {
  applyDancerMarkerLook,
  useDancerMarkerLookScopeStore,
  type DancerMarkerLookScope,
} from "../lib/applyDancerMarkerLook";
import { shell } from "../theme/choreoShell";
import {
  DANCER_COLOR_RANDOM,
  modDancerColorIndex,
  normalizeDancerFacingDeg,
  randomDancerColorIndices,
} from "../lib/dancerColorPalette";
import { sliceMarkerBadgeForStorage } from "../lib/markerBadge";
import type { DancerMarkerShape } from "../lib/dancerMarkerShape";
import {
  pointerInViewportTrashRevealZone,
} from "../lib/stageBoardRosterAndTrash";
import {
  countProjectRosterMembers,
  enrichDancerSpotsFromCrew,
} from "../lib/memberRosterSheetFields";
import {
  removeMembersFromStage,
  shouldConfirmMemberDeleteScope,
  type MemberDeleteScope,
} from "../lib/removeMemberFromStage";
import { MemberDeleteScopeDialog } from "./MemberDeleteScopeDialog";
import {
  applySetPieceResizePct,
  clamp,
  EMPTY_FLOOR_TEXT_DRAFT,
  floorTextDraftColorHex,
  floorTextLayer,
  floorTextMarkupScale,
  FLOOR_TEXT_DEFAULT_FONT,
  getSetPieceCoordRoot,
  groupScaleForHandle,
  MIN_SET_PIECE_H_PCT,
  MIN_SET_PIECE_W_PCT,
  round2,
  setPieceLayer,
  setPieceRotationDegDisplay,
  type GroupBoxHandle,
  type SetPieceResizeHandle,
} from "../lib/stageBoardModelHelpers";
import { computeStageContextMenuStyle } from "../lib/stageContextMenuGeometry";
import { buildStageBoardExportColumnProps } from "../lib/buildStageBoardExportColumnProps";
import {
  FLOOR_TEXT_TAP_DRAG_THRESHOLD_PX,
  pickNextDancerInStack,
  removeDancerFromSelection,
  removeDancersFromSelection,
  replaceSelectionWithSingle,
  toggleDancerAdditiveSelection,
  type StageDancerSnapMode,
} from "../engine/stage";
import { useStageBoardInteractionStore } from "../store/stage/stageBoardInteractionStore";
import { STAGE_BOARD_ABORT_POINTER_GESTURES } from "../lib/stageBoardGestureAbort";

/** タッチ時、指で隠れないようマーカーを指より上に置くオフセット（px） */
const TOUCH_DANCER_FINGER_CLEARANCE_PX = 56;
/** ここに含まれる要素のタップでは選択を解除しない（舞台本体・ボタン・パネル・メニュー） */
const KEEP_STAGE_SELECTION_TAP_SELECTOR = [
  "#stage-export-root",
  ".stage-board-main-slot",
  "button",
  "a",
  "input",
  "select",
  "textarea",
  "label",
  "[contenteditable='true']",
  "[role='button']",
  "[role='menu']",
  "[role='menuitem']",
  "[role='dialog']",
  "[role='toolbar']",
  "[role='slider']",
  "[role='radiogroup']",
  "[role='listbox']",
  "[data-editor-sheet-root]",
  "[data-mobile-menu-sheet]",
  "[data-stage-edit-dock]",
  "[data-selection-arrange-panel]",
  "[data-selection-display-panel]",
  "[data-selection-compare-panel]",
].join(", ");
/** この床幅（px）未満のときだけ個別の印径・名前 px を床幅比で縮める */
const NARROW_FLOOR_REFERENCE_PX = 640;

/**
 * ステージボードの実装本体。`useStageDancerMarkerElements` / `useSetPieceBlockElements` 等で束ね、return 直前では次の順にオブジェクトを組み立てる:
 * `buildStageBoardExportColumnProps` → `stageBoardLayoutSlots` → `stageBoardOverlaysProps`（`useMemo`）→ `StageBoardShell`。
 */
export function StageBoardBody({
  project,
  setProject,
  playbackDancers,
  browseFormationDancers = null,
  previewDancers = null,
  onRequestLayoutEditFromStage,
  editFormationId = null,
  stageInteractionsEnabled = true,
  playbackSetPieces = null,
  browseSetPieces = null,
  playbackFloorMarkup = null,
  browseFloorMarkup = null,
  globalFloorMarkup = null,
  onUpdateGlobalFloorMarkup,
  floorTextPlaceSession = null,
  onFloorTextPlaceSessionChange,
  viewportTextOverlayRoot = null,
  floorMarkupTool: floorMarkupToolProp,
  onFloorMarkupToolChange,
  floorLineScope: floorLineScopeProp,
  onFloorLineScopeChange,
  hideFloorMarkupFloatingToolbars = false,
  textPanelPortalTarget,
  onGestureHistoryBegin,
  onGestureHistoryEnd,
  onGestureHistoryCancel,
  historyOverlayEpoch = 0,
  markHistorySkipNextPush,
  studentViewerFocus = null,
  markerDisplayScale = 1,
  nameLabelDisplayScale = 1,
  nameLabelAutoFit = false,
  compactViewportChrome = false,
  compactLandscapeViewport = false,
  hideStageFloorTextMarkup = false,
  audienceEdgeOverride,
  trashDropEdge = "left",
  onOpenTextEditSheet,
  showMotionArrows = false,
  onOpenDancerPathEditor,
  enablePinchViewport = false,
  onCreateNextCue,
  editCueId = null,
  onSleeveCurtainsChange,
  onCenterMarksChange,
  stageArchitectureEditActive = false,
  onStageLightsChange,
  selectedStageLightId = null,
  onSelectStageLightId,
}: StageBoardBodyProps) {
  const {
    isPlaying,
    formations,
    activeFormationId,
    snapGrid,
    gridSpacingMm,
    audienceEdge: projectAudienceEdge,
    stageWidthMm,
    stageDepthMm,
    sideStageMm,
    backStageMm,
    centerFieldGuideIntervalMm,
    viewMode,
    dancerMarkerDiameterPx,
    dancerMarkerDiameterMm,
    stageGridLinesVertical,
    stageGridLinesHorizontal,
    dancerLabelBelow,
    gridStep,
    hanamichiEnabled,
    hanamichiDepthPct,
    stageShape,
    stageShapeActive,
    stageShapeSvgPoints,
    stageShapeMaskPath,
    floorMarkupTool,
    setFloorMarkupTool,
    floorLineDraft,
    setFloorLineDraft,
    floorLineScope,
    setFloorLineScope,
    floorLineSessionRef,
    stageMainFloorRef,
    setMainFloorPxWidth,
    mainFloorPxWidth,
    baseMarkerPx,
    nameBelowClearanceExtraPx,
  } = useStageBoardController({
    project,
    floorMarkupTool: floorMarkupToolProp,
    onFloorMarkupToolChange,
    floorLineScopeProp,
    onFloorLineScopeChange,
  });
  const audienceEdge = audienceEdgeOverride ?? projectAudienceEdge;
  const { t } = useI18n();

  const {
    stageResizeDraft,
    hoveredStageHandle,
    setHoveredStageHandle,
    onStageCornerResizeDown,
    resizeDraftActive,
  } = useStageBoardStageResize({
    setProject,
    viewMode,
    stageInteractionsEnabled,
    playbackDancers,
    previewDancers,
    audienceEdge,
    stageWidthMm,
    stageDepthMm,
    sideStageMm,
    backStageMm,
  });

  /** 画面端のゴミ箱帯（`position: fixed` で body に portal） */
  const trashDockViewportRef = useRef<HTMLDivElement>(null);
  const stageContextMenuRef = useRef<HTMLDivElement>(null);
  const trashHotRef = useRef(false);
  const dragRef = useRef<{
    dancerId: string;
    offsetXPx: number;
    offsetYPx: number;
    startXPct: number;
    startYPct: number;
  } | null>(null);
  const setPieceDragRef = useRef<
    | {
        mode: "move";
        pieceId: string;
        offsetXPx: number;
        offsetYPx: number;
      }
    | {
        mode: "resize";
        pieceId: string;
        handle: SetPieceResizeHandle;
        start: { xPct: number; yPct: number; wPct: number; hPct: number };
        startClientX: number;
        startClientY: number;
        floorWpx: number;
        floorHpx: number;
      }
    | {
        mode: "rotate";
        pieceId: string;
        startRotationDeg: number;
        startPointerRad: number;
        centerClientX: number;
        centerClientY: number;
      }
    | null
  >(null);

  /**
   * ドラッグ中に表示するスナップ補助線。
   * - `x`: 縦のガイド線（左右方向にセンター/他ダンサーと揃ったとき）
   * - `y`: 横のガイド線（前後方向にセンター/他ダンサーと揃ったとき）
   */
  const [alignGuides, setAlignGuides] = useState<{
    x: number | null;
    y: number | null;
  }>({ x: null, y: null });

  /** ダブルクリックで開くメンバー編集ダイアログの対象ダンサー id */
  const [dancerQuickEditId, setDancerQuickEditId] = useState<string | null>(
    null,
  );
  /**
   * ステージ上で選択中のダンサー ID（複数可）。状態は `useStageBoardInteractionStore`。
   * - 1 件なら Alt+矢印で微移動できる（従来の microNudgeDancerId の役割）。
   * - 2 件以上ならステージに枠が出て、8 ハンドルで群全体を比率スケールできる。
   * - 1 件以上なら代表ダンサーの右下に小さなハンドルが出て、○の直径を変更できる。
   */
  const selectedDancerIds = useStageBoardInteractionStore(
    (s) => s.selectedDancerIds,
  );
  const setSelectedDancerIds = useStageBoardInteractionStore(
    (s) => s.setSelectedDancerIds,
  );
  const clearSelectedDancers = useStageBoardInteractionStore(
    (s) => s.clearSelectedDancers,
  );
  const hasDancerSelection = selectedDancerIds.length > 0;
  /** タッチ操作では、舞台・操作 UI 以外の画面をタップしたら選択解除 */
  useEffect(() => {
    if (!hasDancerSelection) return;
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch" && e.pointerType !== "pen") return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (target.closest(KEEP_STAGE_SELECTION_TAP_SELECTOR)) return;
      clearSelectedDancers();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [hasDancerSelection, clearSelectedDancers]);
  const [selectedSetPieceId, setSelectedSetPieceId] = useState<string | null>(
    null,
  );
  /** 設置済み床テキストのドラッグ移動 */
  const floorMarkupTextDragRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    startXPct: number;
    startYPct: number;
    layer: "stage" | "screen";
  } | null>(null);
  /**
   * ツール未選択時: テキスト上でポインタダウンした直後はここに保持し、
   * 微小移動ならタップ（編集モードへ）、それ以上ならドラッグ移動に切り替える。
   */
  const floorTextTapOrDragRef = useRef<FloorTextTapOrDragPayload | null>(null);
  /** 床テキスト枠の角ドラッグで scale を変える */
  const floorTextResizeDragRef = useRef<FloorTextResizeDragPayload | null>(
    null,
  );
  /** 置き場所プレビューをドラッグ中 */
  const floorTextPlaceDragRef = useRef<{
    startClientX: number;
    startClientY: number;
    startXPct: number;
    startYPct: number;
    session: FloorTextPlaceSession;
  } | null>(null);
  /** 床テキストツール：入力内容と次に置くときの書式 */
  const [floorTextDraft, setFloorTextDraft] = useState<FloorTextDraftShape>({
    ...EMPTY_FLOOR_TEXT_DRAFT,
  });
  /** 選択中の床テキスト id（スライダー・本文はこの項目を更新、空床クリックで移動） */
  const [floorTextEditId, setFloorTextEditId] = useState<string | null>(null);
  /** 角枠表示のみ（シングルタップ）。ダブルクリックでインライン編集 */
  const [selectedFloorTextId, setSelectedFloorTextId] = useState<string | null>(
    null,
  );
  /** Shift+クリックで選択した複数テキストの id 一覧（ツールなし時のみ） */
  const [selectedFloorTextIds, setSelectedFloorTextIds] = useState<string[]>([]);
  /** 複数テキスト一括ドラッグのセッション ref */
  const floorTextMultiDragRef = useRef<FloorTextMultiDragPayload | null>(null);
  /** ダブルクリックでその場編集するテキストの画面上位置 */
  const [floorTextInlineRect, setFloorTextInlineRect] = useState<{
    id: string;
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  /** テキストツール：マウス位置ゴーストプレビュー用のステージ内 % 座標 */
  const [floorGhostPos, setFloorGhostPos] = useState<{ xPct: number; yPct: number }>({ xPct: 50, yPct: 50 });
  /** ドラッグ中のマーキー（範囲選択の四角）。pct 座標で親床内を示す */
  const [marquee, setMarquee] = useState<{
    startXPct: number;
    startYPct: number;
    curXPct: number;
    curYPct: number;
  } | null>(null);
  const marqueeSessionRef = useRef<{
    startClientX: number;
    startClientY: number;
    startXPct: number;
    startYPct: number;
    floorWpx: number;
    floorHpx: number;
    additive: boolean;
    baseIds: string[];
    movedPx: number;
  } | null>(null);
  /** 空床ダブルタップ／ダブルクリックで全員選択 */
  const floorDoubleTapRef = useRef<{ t: number; x: number; y: number } | null>(
    null,
  );
  const STAGE_FLOOR_DOUBLE_TAP_MS = 320;
  const STAGE_FLOOR_DOUBLE_TAP_PX = 28;
  /** 複数ダンサー選択時の群移動／群スケール操作セッション */
  const groupDragRef = useRef<
    | {
        mode: "move";
        ids: string[];
        startPositions: Map<string, { xPct: number; yPct: number }>;
        startClientX: number;
        startClientY: number;
        floorWpx: number;
        floorHpx: number;
      }
    | {
        mode: "scale";
        handle: GroupBoxHandle;
        ids: string[];
        startBox: { x0: number; y0: number; x1: number; y1: number };
        startPositions: Map<string, { xPct: number; yPct: number }>;
        startClientX: number;
        startClientY: number;
        floorWpx: number;
        floorHpx: number;
      }
    | null
  >(null);
  /**
   * 代表ダンサーの右下ハンドルで、選択中のダンサー群の○サイズ（px）を変更するセッション。
   * 複数選択時は基準直径＋差分の同一直径を全員に適用する。
   */
  const markerResizeRef = useRef<{
    startClientX: number;
    startClientY: number;
    startSizes: Map<string, number>;
    ids: string[];
    anchorSizePx: number;
  } | null>(null);
  /** サイズドラッグ中は選択中ダンサー ID → 仮の直径 px を保持してライブプレビュー */
  const [markerDiamDraft, setMarkerDiamDraft] = useState<Map<
    string,
    number
  > | null>(null);
  /** 名前サイズハンドルドラッグ中のプレビュー（ID → px） */
  const nameBelowFontResizeRef = useRef<{
    startClientY: number;
    startFonts: Map<string, number>;
    ids: string[];
    anchorFontPx: number;
  } | null>(null);
  const [nameBelowFontDraft, setNameBelowFontDraft] = useState<Map<
    string,
    number
  > | null>(null);
  /** ○ / 名前サイズ変更後の適用範囲確認（このキュー / すべて） */
  const [sizeApplyPending, setSizeApplyPending] = useState<{
    kind: StageSizeApplyKind;
    overrides: Map<string, number>;
  } | null>(null);
  /** メンバー削除の適用範囲確認（このキュー / すべて） */
  const [memberDeletePending, setMemberDeletePending] = useState<{
    dancerIds: string[];
    formationId: string;
    label?: string;
  } | null>(null);
  /**
   * 回転ハンドルドラッグ中の向きプレビュー（選択中の各 ID → 度）。
   * ポインターアップでプロジェクトに確定するまで `facingDeg` 表示に使う。
   */
  const [markerFacingDraft, setMarkerFacingDraft] = useState<Map<
    string,
    number
  > | null>(null);
  const markerRotateRef = useRef<{
    centerClientX: number;
    centerClientY: number;
    startPointerAngle: number;
    startFacings: Map<string, number>;
    ids: string[];
    /** 2 人以上＋選択枠あり：位置もまとめて回す。1 人は向きのみ。 */
    mode: "facing" | "groupRigid";
    startPositions?: Map<string, { xPct: number; yPct: number }>;
  } | null>(null);
  /** `markerFacingDraft` と同内容をポインターアップで確実に読むため */
  const markerFacingDraftRef = useRef<Map<string, number> | null>(null);
  /**
   * 複数選択の回転ドラッグ中のみ：各 ID の仮 `xPct` / `yPct`（選択枠中心まわりの剛体回転）。
   */
  const [markerGroupPosDraft, setMarkerGroupPosDraft] = useState<Map<
    string,
    { xPct: number; yPct: number }
  > | null>(null);
  const markerGroupPosDraftRef = useRef<Map<
    string,
    { xPct: number; yPct: number }
  > | null>(null);
  const [shapePreviewById, setShapePreviewById] = useState<Map<
    string,
    { xPct: number; yPct: number }
  > | null>(null);
  const [shapePreviewMeta, setShapePreviewMeta] = useState<{
    presetId: string;
    movementCostPct: number;
  } | null>(null);
  const [depthPreviewById, setDepthPreviewById] = useState<Map<
    string,
    { xPct: number; yPct: number }
  > | null>(null);
  const [rotationPreviewById, setRotationPreviewById] = useState<Map<
    string,
    { xPct: number; yPct: number }
  > | null>(null);
  const [rotationPreviewDir, setRotationPreviewDir] = useState<
    "cw" | "ccw" | null
  >(null);
  const [tidyPreviewById, setTidyPreviewById] = useState<Map<
    string,
    { xPct: number; yPct: number }
  > | null>(null);
  const [tidyPreviewActionId, setTidyPreviewActionId] = useState<
    StageTidyAction["id"] | null
  >(null);
  const [, setDepthPreviewPair] = useState<{
    colA: number;
    colB: number;
  } | null>(null);
  const [depthGuidesVisible, setDepthGuidesVisible] = useState(false);
  const [rankPickSlot, setRankPickSlot] = useState<"a" | "b">("a");
  const [rankPickA, setRankPickA] = useState<number[]>([]);
  const [rankPickB, setRankPickB] = useState<number[]>([]);
  const {
    toast: shapePreviewToast,
    showToast: showShapePreviewToast,
    dismiss: dismissShapePreviewToast,
  } = useExportToast(5200);
  const shapePreviewKeyRef = useRef<string>("");

  const {
    rot,
    effStageWidthMm,
    effStageDepthMm,
    Wmm,
    Dmm,
    Smm,
    Bmm,
    hasStageDims,
    outerWmm,
    outerDmm,
    stageAspectRatio,
    showShell,
    mmSnapGrid,
    showStageMmGridOverlay,
  } = useStageBoardLayoutAfterDraft({
    stageResizeDraft,
    stageWidthMm,
    stageDepthMm,
    sideStageMm,
    backStageMm,
    audienceEdge,
    floorRef: stageMainFloorRef,
    setMainFloorPxWidth,
    project,
    stageGridLinesVertical,
    stageGridLinesHorizontal,
  });
  const markerScale =
    typeof markerDisplayScale === "number" &&
    Number.isFinite(markerDisplayScale) &&
    markerDisplayScale > 0
      ? markerDisplayScale
      : 1;

  const scaleMarkerPx = useCallback(
    (px: number) =>
      Math.max(
        MARKER_PX_MIN,
        Math.min(MARKER_PX_MAX, Math.round(px * markerScale)),
      ),
    [markerScale],
  );

  /**
   * 個別 sizePx・名前 px は PC の床幅で決めた値なので、スマホなど床が狭いときだけ床幅に比例して縮める。
   * （既定の印径は床幅連動済みなので対象外）
   */
  const narrowFloorScale =
    mainFloorPxWidth > 0
      ? Math.min(1, mainFloorPxWidth / NARROW_FLOOR_REFERENCE_PX)
      : 1;

  /** ダンサー 1 人分の実効サイズ（px）。draft > 個別 sizePx > プロジェクト共通、の順で解決。 */
  const effectiveMarkerPx = useCallback(
    (d: DancerSpot) => {
      const draft = markerDiamDraft?.get(d.id);
      if (typeof draft === "number" && Number.isFinite(draft)) {
        return scaleMarkerPx(draft * narrowFloorScale);
      }
      if (typeof d.sizePx === "number" && Number.isFinite(d.sizePx)) {
        return scaleMarkerPx(d.sizePx * narrowFloorScale);
      }
      return scaleMarkerPx(baseMarkerPx);
    },
    [markerDiamDraft, baseMarkerPx, scaleMarkerPx, narrowFloorScale],
  );

  /** 名下ラベルの実効フォント（px）。床幅連動の ○ 表示サイズではなく保存値ベースで解決。 */
  // resolveNameBelowFontPx は dancersForStageMarkers 確定後に定義（自動フィット用）

  /** 回転ドラッグ中はドラフト、それ以外は `facingDeg`（未設定は 0）。 */
  const effectiveFacingDeg = useCallback(
    (d: DancerSpot): number => {
      const fd = markerFacingDraft?.get(d.id);
      if (typeof fd === "number" && Number.isFinite(fd)) return fd;
      const raw =
        typeof d.facingDeg === "number" && Number.isFinite(d.facingDeg)
          ? d.facingDeg
          : 0;
      return raw;
    },
    [markerFacingDraft],
  );

  /** ゴミ箱ドロップゾーン上でダンサーをドラッグ中 */
  const [trashHot, setTrashHot] = useState(false);
  /** ポインタが画面端付近まで来たときだけゴミ箱 UI を出す */
  const [, setTrashUiVisible] = useState(false);
  const trashRevealActiveRef = useRef(false);
  /**
   * ドラッグ開始時点の座標を薄く重ね表示（ポインタアップで消える）。
   */
  const [dragGhostById, setDragGhostById] = useState<Map<
    string,
    { xPct: number; yPct: number }
  > | null>(null);
  /** ステージ上の右クリックメニュー（ダンサー / 床テキスト / 大道具） */
  const [stageContextMenu, setStageContextMenu] =
    useState<StageBoardContextMenuState>(null);
  /**
   * ステージ直下の「選択中の色」一括ツールバー。
   * 左クリックで選んだだけでは出さず、ステージ上のダンサーを右クリックしたあとだけ表示する。
   */
  const [showStageDancerColorToolbar, setShowStageDancerColorToolbar] =
    useState(false);
  /** 範囲選択枠の緑ボタンから開く大きな操作パネル */
  const [dancerSelectionSheetOpen, setDancerSelectionSheetOpen] =
    useState(false);
  const [prevCueCompareOn, setPrevCueCompareOn] = useState(false);
  const [prevCueMotionViewOn, setPrevCueMotionViewOn] = useState(false);
  const [dockSectionRequest, setDockSectionRequest] = useState<{
    requestId: number;
    section: "shape" | "display" | "sort";
  } | null>(null);
  const dockSectionRequestIdRef = useRef(0);
  /** コンテキストメニューから追加した直近の照明（同じ照明を追加用） */
  const lastStageLightTemplateRef = useRef<StageLightFixture | null>(null);
  /** 右クリック位置（メニューを閉じても座標を残す） */
  const stageLightMenuPointRef = useRef<{
    clientX: number;
    clientY: number;
  } | null>(null);
  const [lightingPresetPickerOpen, setLightingPresetPickerOpen] =
    useState(false);
  const [lightingPresetPickerList, setLightingPresetPickerList] = useState<
    LightingPresetItem[]
  >([]);

  useEffect(() => {
    return subscribeStageDockSectionRequest((req) => {
      dockSectionRequestIdRef.current = Math.max(
        dockSectionRequestIdRef.current,
        req.requestId
      );
      setDockSectionRequest({
        requestId: req.requestId,
        section: req.section,
      });
    });
  }, []);

  const stageEditDockHost = useSyncExternalStore(
    subscribeStageEditDockHost,
    getStageEditDockHost,
    getStageEditDockHost
  );
  /**
   * 複数の一括移動・枠スケール・剛体回転ドラッグ中は、選択メンバーの○内番号と名前を隠す。
   */
  const [bulkHideDancerGlyphs, setBulkHideDancerGlyphs] = useState(false);
  /** 群剛体回転ドラッグ中の累積回転角（度）— 角度バッジ表示用 */
  const [groupRotateGuideDeltaDeg, setGroupRotateGuideDeltaDeg] = useState<
    number | null
  >(null);
  const formationIdForWrites =
    editFormationId != null && formations.some((f) => f.id === editFormationId)
      ? editFormationId
      : activeFormationId;

  const lastFormationResetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (lastFormationResetIdRef.current === formationIdForWrites) return;
    lastFormationResetIdRef.current = formationIdForWrites;

    // 切替時もドラッグ結果を Undo 可能に残す（Cancel だと立ち位置だけ変わり履歴が消える）
    onGestureHistoryEnd?.();
    setShapePreviewById(null);
    setShapePreviewMeta(null);
    setDepthPreviewById(null);
    setDepthPreviewPair(null);
    setRotationPreviewById(null);
    setRotationPreviewDir(null);
    setTidyPreviewById(null);
    setTidyPreviewActionId(null);
    shapePreviewKeyRef.current = "";
    setDancerQuickEditId((id) => (id === null ? id : null));
    const liveIds = (
      formations.find((f) => f.id === formationIdForWrites)?.dancers ?? []
    ).map((d) => d.id);
    setSelectedDancerIds((ids) => {
      const next = retainDancerIdsInFormation(ids, liveIds);
      if (
        next.length === ids.length &&
        next.every((id, i) => id === ids[i])
      ) {
        return ids;
      }
      return next;
    });
    setStageContextMenu((m) => (m === null ? m : null));
    setDancerSelectionSheetOpen(false);
    setSelectedSetPieceId((id) => (id === null ? id : null));
    setMarquee(null);
    marqueeSessionRef.current = null;
    groupDragRef.current = null;
    markerResizeRef.current = null;
    markerRotateRef.current = null;
    markerFacingDraftRef.current = null;
    markerGroupPosDraftRef.current = null;
    floorMarkupTextDragRef.current = null;
    floorTextTapOrDragRef.current = null;
    floorTextPlaceDragRef.current = null;
    floorTextResizeDragRef.current = null;
    setMarkerDiamDraft(null);
    setNameBelowFontDraft(null);
    setSizeApplyPending(null);
    setMarkerFacingDraft(null);
    setMarkerGroupPosDraft(null);
    setDragGhostById(null);
    setFloorMarkupTool((tool) => (tool === null ? tool : null));
    floorLineSessionRef.current = null;
    setFloorLineDraft(null);
    setFloorTextDraft((draft) => {
      try {
        if (JSON.stringify(draft) === JSON.stringify(EMPTY_FLOOR_TEXT_DRAFT)) {
          return draft;
        }
      } catch {
        /** fall through */
      }
      return { ...EMPTY_FLOOR_TEXT_DRAFT };
    });
    setFloorTextEditId((id) => (id === null ? id : null));
    setSelectedFloorTextId((id) => (id === null ? id : null));
    setSelectedFloorTextIds((ids) => (ids.length === 0 ? ids : []));
    setFloorTextInlineRect(null);
    setShowStageDancerColorToolbar(false);
    setBulkHideDancerGlyphs(false);
    setGroupRotateGuideDeltaDeg(null);
  }, [
    formationIdForWrites,
    formations,
    onGestureHistoryEnd,
    setSelectedDancerIds,
  ]);

  /** Undo/Redo 後は仮配置プレビューを捨て、永続座標だけを見せる */
  useEffect(() => {
    if (historyOverlayEpoch === 0) return;
    setShapePreviewById(null);
    setShapePreviewMeta(null);
    setDepthPreviewById(null);
    setDepthPreviewPair(null);
    setRotationPreviewById(null);
    setRotationPreviewDir(null);
    setTidyPreviewById(null);
    setTidyPreviewActionId(null);
    shapePreviewKeyRef.current = "";
    markerGroupPosDraftRef.current = null;
    setMarkerGroupPosDraft(null);
    setDragGhostById(null);
  }, [historyOverlayEpoch]);

  /** ピンチ拡大など: 進行中のドラッグを破棄する */
  useEffect(() => {
    const abort = () => {
      const hadGesture =
        dragRef.current != null ||
        groupDragRef.current != null ||
        setPieceDragRef.current != null ||
        markerResizeRef.current != null ||
        markerRotateRef.current != null ||
        floorMarkupTextDragRef.current != null ||
        floorTextResizeDragRef.current != null ||
        floorTextPlaceDragRef.current != null ||
        floorTextMultiDragRef.current != null ||
        floorTextTapOrDragRef.current != null ||
        marqueeSessionRef.current != null;
      // 既に動いた立ち位置を Undo できるように End（Cancel だと履歴が消える）
      if (hadGesture) {
        if (onGestureHistoryEnd) onGestureHistoryEnd();
        else onGestureHistoryCancel?.();
      }
      dragRef.current = null;
      groupDragRef.current = null;
      setPieceDragRef.current = null;
      markerResizeRef.current = null;
      markerRotateRef.current = null;
      markerFacingDraftRef.current = null;
      markerGroupPosDraftRef.current = null;
      floorMarkupTextDragRef.current = null;
      floorTextTapOrDragRef.current = null;
      floorTextResizeDragRef.current = null;
      floorTextPlaceDragRef.current = null;
      floorTextMultiDragRef.current = null;
      marqueeSessionRef.current = null;
      setMarquee(null);
      setMarkerDiamDraft(null);
      setMarkerFacingDraft(null);
      setMarkerGroupPosDraft(null);
      setDragGhostById(null);
      setBulkHideDancerGlyphs(false);
      setAlignGuides({ x: null, y: null });
      setTrashUiVisible(false);
      trashRevealActiveRef.current = false;
      setGroupRotateGuideDeltaDeg(null);
      setStageContextMenu(null);
      setFloorTextEditId(null);
      setFloorTextInlineRect(null);
    };
    window.addEventListener(STAGE_BOARD_ABORT_POINTER_GESTURES, abort);
    return () => {
      window.removeEventListener(STAGE_BOARD_ABORT_POINTER_GESTURES, abort);
    };
  }, [onGestureHistoryEnd, onGestureHistoryCancel]);

  useEffect(() => {
    setShowStageDancerColorToolbar(false);
  }, [selectedDancerIds.join(",")]);

  useEffect(() => {
    if (!stageContextMenu) return;
    const close = (e: PointerEvent) => {
      const el = stageContextMenuRef.current;
      if (el && e.target instanceof Node && el.contains(e.target)) return;
      setStageContextMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setStageContextMenu(null);
    };
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [stageContextMenu]);

  const activeFormation = useMemo(
    () => formations.find((f) => f.id === activeFormationId),
    [formations, activeFormationId],
  );

  const writeFormation = useMemo(
    () => formations.find((f) => f.id === formationIdForWrites),
    [formations, formationIdForWrites],
  );

  const displayDancers =
    previewDancers ??
    playbackDancers ??
    browseFormationDancers ??
    activeFormation?.dancers ??
    [];

  const positionOverlays = useMemo(
    () => ({
      shapePreviewById,
      depthPreviewById,
      rotationPreviewById,
      tidyPreviewById,
      groupPosDraft: markerGroupPosDraft,
    }),
    [shapePreviewById, depthPreviewById, rotationPreviewById, tidyPreviewById, markerGroupPosDraft],
  );

  /** 群の剛体回転ドラッグ中／形プレビュー中は仮座標で上書き（合成は getEffectiveDancerPosition） */
  const dancersForStageMarkers = useMemo(
    () => applyEffectivePositions(displayDancers, positionOverlays),
    [displayDancers, positionOverlays],
  );

  const nameLabelUserScale =
    typeof nameLabelDisplayScale === "number" &&
    Number.isFinite(nameLabelDisplayScale) &&
    nameLabelDisplayScale > 0
      ? nameLabelDisplayScale
      : 1;

  /** 閲覧: 名下ラベルの重なりを減らす自動倍率 */
  const nameLabelAutoFitScale = useMemo(() => {
    if (!nameLabelAutoFit || !dancerLabelBelow) return 1;
    if (dancersForStageMarkers.length < 2 || !(mainFloorPxWidth > 40)) return 1;
    const floorH =
      stageMainFloorRef.current?.clientHeight ?? mainFloorPxWidth * 1.25;
    if (!(floorH > 40)) return 1;
    const sample = dancersForStageMarkers[0]!;
    const stablePx = stableDancerMarkerPxForNameFont(
      sample,
      project.dancerMarkerDiameterPx
    );
    const baseFont = effectiveNameBelowFontPx(
      sample,
      stablePx,
      nameBelowFontDraft?.get(sample.id)
    );
    const fontBeforeAuto = Math.max(
      6,
      baseFont * markerScale * nameLabelUserScale
    );
    const markerPxSample = scaleMarkerPx(stablePx);
    const labelOffsetPx = dancerNameBelowLabelOffsetPx(
      markerPxSample,
      nameBelowClearanceExtraPx
    );
    return computeViewerNameOverlapFitScale({
      dancers: dancersForStageMarkers.map((d) => ({
        xPct: d.xPct,
        yPct: d.yPct,
        label: d.label || "?",
      })),
      floorW: mainFloorPxWidth,
      floorH,
      markerPx: markerPxSample,
      nameFontPx: fontBeforeAuto,
      labelOffsetPx,
    });
  }, [
    nameLabelAutoFit,
    dancerLabelBelow,
    dancersForStageMarkers,
    mainFloorPxWidth,
    stageMainFloorRef,
    project.dancerMarkerDiameterPx,
    nameBelowFontDraft,
    markerScale,
    nameLabelUserScale,
    scaleMarkerPx,
    nameBelowClearanceExtraPx,
  ]);

  /** 名下ラベルの実効フォント（px）。閲覧時は印倍率・手動倍率・自動フィットを掛け合わせる。 */
  const resolveNameBelowFontPx = useCallback(
    (d: DancerSpot, _markerPx?: number) => {
      const base = effectiveNameBelowFontPx(
        d,
        stableDancerMarkerPxForNameFont(d, project.dancerMarkerDiameterPx),
        nameBelowFontDraft?.get(d.id)
      );
      const scaled =
        base *
        markerScale *
        nameLabelUserScale *
        nameLabelAutoFitScale *
        narrowFloorScale;
      return clampNameBelowFontPx(scaled);
    },
    [
      nameBelowFontDraft,
      project.dancerMarkerDiameterPx,
      markerScale,
      nameLabelUserScale,
      nameLabelAutoFitScale,
      narrowFloorScale,
    ]
  );

  /**
   * ドラッグゴースト描画は pointermove ごとに走るため、
   * ghostId -> dancer / index を先に Map 化して find 系の線形探索を避ける。
   */
  const stageDancersForLookup = useMemo(
    () => writeFormation?.dancers ?? activeFormation?.dancers ?? [],
    [writeFormation?.dancers, activeFormation?.dancers],
  );
  const stageEditMode = useMemo(
    () =>
      resolveStageEditMode(
        selectedDancerIds,
        stageDancersForLookup.map((d) => d.id)
      ),
    [selectedDancerIds, stageDancersForLookup],
  );
  const editCueOrdinal = useMemo(
    () => cueNumberById(project.cues, editCueId),
    [project.cues, editCueId],
  );
  const prevCueDancers = useMemo(
    () => resolvePreviousCueDancers(project.cues, formations, editCueId),
    [project.cues, formations, editCueId],
  );
  const nextCueDancers = useMemo(
    () => resolveNextCueDancers(project.cues, formations, editCueId),
    [project.cues, formations, editCueId],
  );
  const travelMatchOptions = useMemo(
    () => listTravelMatchCueOptions(project.cues, formations, editCueId),
    [project.cues, formations, editCueId],
  );
  const stageDancerById = useMemo(
    () => new Map(stageDancersForLookup.map((d) => [d.id, d] as const)),
    [stageDancersForLookup],
  );
  const stageDancerIndexById = useMemo(
    () => new Map(stageDancersForLookup.map((d, i) => [d.id, i] as const)),
    [stageDancersForLookup],
  );

  const displaySetPieces: SetPiece[] =
    previewDancers != null && previewDancers.length > 0
      ? (writeFormation?.setPieces ?? [])
      : (playbackSetPieces ??
        browseSetPieces ??
        writeFormation?.setPieces ??
        []);

  const displayFloorMarkup: StageFloorMarkup[] =
    previewDancers != null && previewDancers.length > 0
      ? (writeFormation?.floorMarkup ?? [])
      : (playbackFloorMarkup ??
        browseFloorMarkup ??
        writeFormation?.floorMarkup ??
        []);

  const screenFloorTexts = useMemo((): StageFloorTextMarkup[] => {
    if (hideStageFloorTextMarkup) return [];
    const out: StageFloorTextMarkup[] = [];
    for (const m of displayFloorMarkup) {
      if (m.kind === "text" && floorTextLayer(m) === "screen") out.push(m);
    }
    return out;
  }, [displayFloorMarkup, hideStageFloorTextMarkup]);

  const stageSetPieces = useMemo(
    () => displaySetPieces.filter((p) => setPieceLayer(p) === "stage"),
    [displaySetPieces],
  );
  const screenSetPieces = useMemo(
    () => displaySetPieces.filter((p) => setPieceLayer(p) === "screen"),
    [displaySetPieces],
  );

  /** 床テキストのその場編集 textarea は親の scale と見た目を揃える */
  const floorTextInlineMarkupScale = useMemo(() => {
    const id = floorTextInlineRect?.id;
    if (!id) return 1;
    const mk = displayFloorMarkup.find(
      (x): x is StageFloorTextMarkup => x.kind === "text" && x.id === id,
    );
    return mk ? floorTextMarkupScale(mk) : 1;
  }, [displayFloorMarkup, floorTextInlineRect?.id]);

  const playbackOrPreview = Boolean(playbackDancers || previewDancers);
  /** 再生中のみ照明編集を止める（雛形プレビュー中は追加・表示を許可） */
  const lightsLockedByPlayback = Boolean(playbackDancers);
  const prevCueCompareAvailable = Boolean(prevCueDancers && !playbackOrPreview);
  const prevCueOverlayOn =
    prevCueCompareAvailable && (prevCueCompareOn || prevCueMotionViewOn);
  const prevCueFromOrdinal = useMemo(
    () => resolvePreviousCueOrdinal(project.cues, editCueId),
    [project.cues, editCueId],
  );
  const prevCueCompareMarks = useMemo(() => {
    if (!prevCueOverlayOn || !prevCueDancers) return [];
    return buildPrevCueCompareMarks({
      prevDancers: prevCueDancers,
      currentDancers: dancersForStageMarkers,
    });
  }, [prevCueOverlayOn, prevCueDancers, dancersForStageMarkers]);
  const prevCueCompareSummary = useMemo(() => {
    if (!prevCueOverlayOn || !prevCueDancers) return null;
    return summarizePrevCueCompare({
      prevDancers: prevCueDancers,
      currentDancers: dancersForStageMarkers,
    });
  }, [prevCueOverlayOn, prevCueDancers, dancersForStageMarkers]);

  /** 選択中ダンサーを囲む bounding box（pct 単位）。2 件以上で表示。`handlePointerDownMarkerRotate` 等が依存するため早期に定義する。 */
  const selectionBox = useMemo(() => {
    if (playbackOrPreview) return null;
    if (viewMode === "view") return null;
    const ids = selectedDancerIds;
    if (ids.length < 2) return null;
    const ds = (
      writeFormation?.dancers ??
      activeFormation?.dancers ??
      []
    ).filter((x) => ids.includes(x.id));
    if (ds.length < 2) return null;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const d of ds) {
      const { xPct: ox, yPct: oy } = getEffectiveDancerPosition(
        d,
        positionOverlays,
      );
      if (ox < x0) x0 = ox;
      if (oy < y0) y0 = oy;
      if (ox > x1) x1 = ox;
      if (oy > y1) y1 = oy;
    }
    if (
      !Number.isFinite(x0) ||
      !Number.isFinite(y0) ||
      !Number.isFinite(x1) ||
      !Number.isFinite(y1)
    )
      return null;
    return { x0, y0, x1, y1 };
  }, [
    selectedDancerIds,
    writeFormation,
    activeFormation,
    playbackOrPreview,
    viewMode,
    positionOverlays,
  ]);

  /**
   * 客席帯・床下の場ミリ数字・翼の印は、閲覧・再生・客席を上にした回転でも欠けないよう、
   * ステージ周りの親は overflow visible（旧: 再生中に hidden にして帯が切れる不具合があった）。
   */

  const setPiecesEditable =
    viewMode !== "view" && stageInteractionsEnabled && !playbackOrPreview;

  const updateActiveFormation = useCallback(
    (
      updater: (
        f: NonNullable<typeof writeFormation>,
      ) => NonNullable<typeof writeFormation>,
    ) => {
      if (
        !writeFormation ||
        viewMode === "view" ||
        stageInteractionsEnabled === false
      )
        return;
      setProject((p) => ({
        ...p,
        formations: p.formations.map((f) =>
          f.id === formationIdForWrites ? updater(f) : f,
        ),
      }));
    },
    [
      writeFormation,
      formationIdForWrites,
      setProject,
      viewMode,
      stageInteractionsEnabled,
    ],
  );

  useEffect(() => {
    if (floorMarkupTool !== "text") {
      setFloorTextEditId(null);
      setFloorTextInlineRect(null);
    }
  }, [floorMarkupTool]);

  /** テキストツール: ステージ床上のマウス位置をゴーストプレビュー用に追跡 */
  useEffect(() => {
    if (floorMarkupTool !== "text") return;
    const el = stageMainFloorRef.current;
    if (!el) return;
    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      setFloorGhostPos({ xPct, yPct });
    };
    el.addEventListener("pointermove", onMove, { passive: true });
    return () => el.removeEventListener("pointermove", onMove);
  }, [floorMarkupTool, stageMainFloorRef]);

  /** ヘッダからの床テキスト配置中はステージ内の旧テキストツールと競合しないよう解除 */
  useEffect(() => {
    if (!floorTextPlaceSession) return;
    setFloorMarkupTool(null);
    setFloorTextEditId(null);
    floorTextTapOrDragRef.current = null;
  }, [floorTextPlaceSession]);

  /** 画面全体配置: 編集グリッド上の空所クリックでプレビュー位置を更新（入力欄・ボタンは除外） */
  // ref で最新値を保持して、ステージクリック時の位置更新リスナーが
  // テキスト入力のたびに再アタッチされないようにする
  const floorTextPlaceSessionRef = useRef(floorTextPlaceSession);
  const onFloorTextPlaceSessionChangeRef = useRef(onFloorTextPlaceSessionChange);
  useEffect(() => { floorTextPlaceSessionRef.current = floorTextPlaceSession; }, [floorTextPlaceSession]);
  useEffect(() => { onFloorTextPlaceSessionChangeRef.current = onFloorTextPlaceSessionChange; }, [onFloorTextPlaceSessionChange]);

  useEffect(() => {
    const root = viewportTextOverlayRoot;
    if (!root || !setPiecesEditable || !writeFormation)
      return;
    const onPointerDownCapture = (e: PointerEvent) => {
      const sess = floorTextPlaceSessionRef.current;
      const onChange = onFloorTextPlaceSessionChangeRef.current;
      if (!sess || !onChange) return;
      if (e.button !== 0) return;
      const t = e.target;
      if (!(t instanceof Element)) return;
      if (!root.contains(t)) return;
      if (
        t.closest(
          "button, input, textarea, select, option, a[href], [role='dialog'], [role='menu'], [data-floor-text-place-preview], [data-floor-text-box], [data-floor-markup]",
        )
      )
        return;
      if (t.closest("[data-dancer-id], [data-set-piece-id]")) return;
      const r = root.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      e.preventDefault();
      const xPct = round2(
        clamp(((e.clientX - r.left) / r.width) * 100, 0, 100),
      );
      const yPct = round2(
        clamp(((e.clientY - r.top) / r.height) * 100, 0, 100),
      );
      onChange({ ...sess, xPct, yPct });
    };
    window.addEventListener("pointerdown", onPointerDownCapture, true);
    return () =>
      window.removeEventListener("pointerdown", onPointerDownCapture, true);
  }, [
    viewportTextOverlayRoot,
    setPiecesEditable,
    writeFormation,
  ]);

  /** 床テキストが削除されたあと、編集中 id が残らないようにする */
  useEffect(() => {
    if (!floorTextEditId || !writeFormation) return;
    const fm = writeFormation.floorMarkup ?? [];
    if (!fm.some((x) => x.id === floorTextEditId && x.kind === "text")) {
      setFloorTextEditId(null);
      setFloorTextDraft({ ...EMPTY_FLOOR_TEXT_DRAFT });
    }
  }, [writeFormation, floorTextEditId]);

  useEffect(() => {
    if (!selectedFloorTextId || !writeFormation) return;
    const fm = writeFormation.floorMarkup ?? [];
    if (!fm.some((x) => x.id === selectedFloorTextId && x.kind === "text")) {
      setSelectedFloorTextId(null);
      setFloorTextInlineRect(null);
    }
  }, [writeFormation, selectedFloorTextId]);

  const removeFloorMarkupById = useCallback(
    (id: string) => {
      if (!writeFormation || !setPiecesEditable) return;
      updateActiveFormation((f) => ({
        ...f,
        floorMarkup: (f.floorMarkup ?? []).filter((x) => x.id !== id),
      }));
      setSelectedFloorTextId((cur) => (cur === id ? null : cur));
      setFloorTextEditId((cur) => (cur === id ? null : cur));
      setSelectedFloorTextIds((prev) => prev.filter((x) => x !== id));
      setFloorTextInlineRect((cur) => (cur?.id === id ? null : cur));
    },
    [writeFormation, setPiecesEditable, updateActiveFormation],
  );

  const removeGlobalFloorMarkupById = useCallback(
    (id: string) => {
      if (!onUpdateGlobalFloorMarkup || !setPiecesEditable) return;
      onUpdateGlobalFloorMarkup((prev) => prev.filter((x) => x.id !== id));
      setSelectedFloorTextId((cur) => (cur === id ? null : cur));
      setFloorTextEditId((cur) => (cur === id ? null : cur));
      setSelectedFloorTextIds((prev) => prev.filter((x) => x !== id));
      setFloorTextInlineRect((cur) => (cur?.id === id ? null : cur));
    },
    [onUpdateGlobalFloorMarkup, setPiecesEditable],
  );

  const handleFloorTextMarkupContextMenu = useCallback(
    (markupId: string, clientX: number, clientY: number) => {
      setStageContextMenu({
        kind: "floorText",
        clientX,
        clientY,
        markupId,
      });
    },
    [],
  );

  const handleFloorTextSelectMarkupTool = useCallback(
    (markupId: string, draft: FloorTextDraftPayload) => {
      setFloorTextEditId(markupId);
      setSelectedFloorTextId(markupId);
      setFloorTextDraft((d) => ({ ...d, ...draft }));
    },
    [],
  );

  const handleFloorTextDoubleClickInline = useCallback(
    (
      m: StageFloorTextMarkup,
      bounds: DOMRect,
      draft: FloorTextDraftPayload,
    ) => {
      setFloorTextInlineRect({
        id: m.id,
        left: bounds.left,
        top: bounds.top,
        width: Math.max(180, bounds.width),
        height: Math.max(56, bounds.height),
      });
      setFloorTextEditId(m.id);
      setSelectedFloorTextId(m.id);
      setFloorTextDraft((d) => ({ ...d, ...draft }));
    },
    [],
  );

  const handleFloorTextColorUpdate = useCallback(
    (id: string, color: string) => {
      updateActiveFormation((f) => ({
        ...f,
        floorMarkup: (f.floorMarkup ?? []).map((x) =>
          x.id === id && x.kind === "text" ? { ...x, color } : x,
        ),
      }));
    },
    [updateActiveFormation],
  );

  const handleFloorTextFontFamilyUpdate = useCallback(
    (id: string, fontFamily: string) => {
      updateActiveFormation((f) => ({
        ...f,
        floorMarkup: (f.floorMarkup ?? []).map((x) =>
          x.id === id && x.kind === "text" ? { ...x, fontFamily } : x,
        ),
      }));
    },
    [updateActiveFormation],
  );

  /** テキスト回転更新 */
  const handleFloorTextRotationUpdate = useCallback(
    (id: string, rotation: number) => {
      const isGlobal = (globalFloorMarkup ?? []).some((x) => x.id === id);
      if (isGlobal && onUpdateGlobalFloorMarkup) {
        onUpdateGlobalFloorMarkup((prev) =>
          prev.map((x) =>
            x.id === id && x.kind === "text" ? { ...x, rotation } : x,
          ),
        );
      } else {
        updateActiveFormation((f) => ({
          ...f,
          floorMarkup: (f.floorMarkup ?? []).map((x) =>
            x.id === id && x.kind === "text" ? { ...x, rotation } : x,
          ),
        }));
      }
    },
    [globalFloorMarkup, onUpdateGlobalFloorMarkup, updateActiveFormation],
  );

  /** ダブルクリック → 右パネル編集シートを開く */
  const handleOpenTextEditSheet = useCallback(
    (m: StageFloorTextMarkup, draft: FloorTextDraftPayload) => {
      const isGlobal = (globalFloorMarkup ?? []).some((x) => x.id === m.id);
      // floorMarkupTool は触らない（floorTextPlaceSession系と競合するため）
      setFloorTextEditId(m.id);
      setSelectedFloorTextId(m.id);
      setFloorTextDraft((d) => ({ ...d, ...draft }));
      onOpenTextEditSheet?.(m.id, draft, isGlobal, m);
    },
    [globalFloorMarkup, onOpenTextEditSheet],
  );

  const handleAddTemplateText = useCallback(
    (text: string) => {
      const col = floorTextDraftColorHex(floorTextDraft.color);
      const fam =
        (floorTextDraft.fontFamily ?? "").trim() || FLOOR_TEXT_DEFAULT_FONT;
      const fs = Math.round(clamp(floorTextDraft.fontSizePx, 8, 56));
      const fw =
        Math.round(clamp(floorTextDraft.fontWeight, 300, 900) / 50) * 50;
      const newId = crypto.randomUUID();
      const newText: StageFloorTextMarkup = {
        kind: "text",
        id: newId,
        xPct: 50,
        yPct: 50,
        text: text.slice(0, 400),
        color: col,
        fontFamily: fam,
        scale: 1,
        fontSizePx: fs,
        fontWeight: fw,
        ...(floorTextDraft.bgColor ? { bgColor: floorTextDraft.bgColor } : {}),
        ...(floorTextDraft.textAlign && floorTextDraft.textAlign !== "left"
          ? { textAlign: floorTextDraft.textAlign }
          : {}),
        ...(floorTextDraft.scope === "formation" &&
        floorTextDraft.showDuringGaps === true
          ? { showDuringGaps: true as const }
          : {}),
      };
      if (floorTextDraft.scope === "global" && onUpdateGlobalFloorMarkup) {
        onUpdateGlobalFloorMarkup((prev) => [...prev, newText]);
        setFloorTextEditId(newId);
        setSelectedFloorTextId(newId);
        setFloorMarkupTool("text");
      } else {
        updateActiveFormation((f) => ({
          ...f,
          floorMarkup: [...(f.floorMarkup ?? []), newText],
        }));
        setFloorTextEditId(newId);
        setSelectedFloorTextId(newId);
        setFloorMarkupTool("text");
      }
    },
    [
      floorTextDraft,
      updateActiveFormation,
      onUpdateGlobalFloorMarkup,
      setFloorTextEditId,
      setFloorMarkupTool,
    ],
  );

  const handleShiftSelectFloorText = useCallback((id: string) => {
    setSelectedFloorTextIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  const floorTextMarkupSharedProps = useMemo(
    () => ({
      viewMode,
      setPiecesEditable,
      playbackOrPreview,
      previewDancers: Boolean(previewDancers),
      floorTextPlaceSession,
      floorMarkupTool,
      selectedFloorTextId,
      floorTextEditId,
      floorTextInlineRectId: floorTextInlineRect?.id,
      floorTextResizeDragRef,
      floorTextTapOrDragRef,
      onContextMenuFloorText: handleFloorTextMarkupContextMenu,
      onRemoveFloorMarkup: removeFloorMarkupById,
      onSelectTextMarkupTool: handleFloorTextSelectMarkupTool,
      onDoubleClickInlineEdit: handleFloorTextDoubleClickInline,
      onUpdateTextColor: handleFloorTextColorUpdate,
      onUpdateTextFontFamily: handleFloorTextFontFamilyUpdate,
      selectedFloorTextIds,
      onShiftSelectFloorText: handleShiftSelectFloorText,
      floorTextMultiDragRef,
      onOpenTextEditSheet: handleOpenTextEditSheet,
      onUpdateTextRotation: handleFloorTextRotationUpdate,
    }),
    [
      viewMode,
      setPiecesEditable,
      playbackOrPreview,
      previewDancers,
      floorTextPlaceSession,
      floorMarkupTool,
      selectedFloorTextId,
      floorTextEditId,
      floorTextInlineRect?.id,
      handleFloorTextMarkupContextMenu,
      removeFloorMarkupById,
      handleFloorTextSelectMarkupTool,
      handleFloorTextDoubleClickInline,
      handleFloorTextColorUpdate,
      handleFloorTextFontFamilyUpdate,
      selectedFloorTextIds,
      handleShiftSelectFloorText,
      handleOpenTextEditSheet,
      handleFloorTextRotationUpdate,
    ],
  );

  const handleFloorTextPlacePreviewPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      if (!floorTextPlaceSession) return;
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      floorTextPlaceDragRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        startXPct: floorTextPlaceSession.xPct,
        startYPct: floorTextPlaceSession.yPct,
        session: { ...floorTextPlaceSession },
      };
    },
    [floorTextPlaceSession],
  );

  const removeFloorLineById = useCallback(
    (id: string) => {
      if (isFloorLineInGlobalMarkup(id, globalFloorMarkup)) {
        removeGlobalFloorMarkupById(id);
        return;
      }
      removeFloorMarkupById(id);
    },
    [globalFloorMarkup, removeGlobalFloorMarkupById, removeFloorMarkupById]
  );

  const displayFloorLines = useMemo(
    () =>
      mergeFloorLineMarkupsForDisplay(displayFloorMarkup, globalFloorMarkup),
    [displayFloorMarkup, globalFloorMarkup]
  );

  const beginFloorLineDraw = useCallback(
    (clientX: number, clientY: number, r: DOMRect) => {
      if (!setPiecesEditable) return;
      if (floorLineScope === "formation" && !writeFormation) return;
      if (floorLineScope === "global" && !onUpdateGlobalFloorMarkup) return;
      const xPct = round2(clamp(((clientX - r.left) / r.width) * 100, 0, 100));
      const yPct = round2(clamp(((clientY - r.top) / r.height) * 100, 0, 100));
      const session = {
        points: [[xPct, yPct]] as [number, number][],
        lastClientX: clientX,
        lastClientY: clientY,
      };
      floorLineSessionRef.current = session;
      setFloorLineDraft([[xPct, yPct]]);
      const move = (ev: PointerEvent) => {
        const s = floorLineSessionRef.current;
        if (!s) return;
        const dx = ev.clientX - s.lastClientX;
        const dy = ev.clientY - s.lastClientY;
        if (Math.hypot(dx, dy) < 4) return;
        if (s.points.length >= 200) return;
        const nx = round2(
          clamp(((ev.clientX - r.left) / r.width) * 100, 0, 100),
        );
        const ny = round2(
          clamp(((ev.clientY - r.top) / r.height) * 100, 0, 100),
        );
        s.points.push([nx, ny]);
        s.lastClientX = ev.clientX;
        s.lastClientY = ev.clientY;
        setFloorLineDraft([...s.points]);
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        const s = floorLineSessionRef.current;
        floorLineSessionRef.current = null;
        setFloorLineDraft(null);
        if (!s) return;
        const newLine = buildFloorLineMarkupFromPoints(s.points);
        if (!newLine) return;
        if (floorLineScope === "global" && onUpdateGlobalFloorMarkup) {
          onUpdateGlobalFloorMarkup((prev) => [...prev, newLine]);
          return;
        }
        if (!writeFormation) return;
        updateActiveFormation((f) => ({
          ...f,
          floorMarkup: [...(f.floorMarkup ?? []), newLine],
        }));
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    },
    [
      writeFormation,
      setPiecesEditable,
      updateActiveFormation,
      floorLineScope,
      onUpdateGlobalFloorMarkup,
    ],
  );

  const removeDancerById = useCallback(
    (dancerId: string) => {
      if (
        !writeFormation ||
        viewMode === "view" ||
        stageInteractionsEnabled === false
      )
        return;
      const spot = writeFormation.dancers.find((x) => x.id === dancerId);
      const run = (scope: MemberDeleteScope) => {
        setProject((p) =>
          removeMembersFromStage(p, {
            formationId: formationIdForWrites,
            cueId: editCueId,
            dancerIds: [dancerId],
            scope,
          }),
        );
        setSelectedDancerIds((ids) =>
          removeDancerFromSelection(ids, dancerId),
        );
        setDancerQuickEditId((id) => (id === dancerId ? null : id));
        setStageContextMenu(null);
        setMemberDeletePending(null);
      };
      if (shouldConfirmMemberDeleteScope(project)) {
        setMemberDeletePending({
          dancerIds: [dancerId],
          formationId: formationIdForWrites,
          label: spot?.label,
        });
        return;
      }
      run("cue");
    },
    [
      writeFormation,
      formationIdForWrites,
      editCueId,
      setProject,
      viewMode,
      stageInteractionsEnabled,
      project,
    ],
  );

  /** 選択（または右クリック対象）のメンバーを複製し、少しずらして追加。新しい印だけ選択する。 */
  const duplicateDancerIds = useCallback(
    (ids: string[], placement: "end" | "after" = "end") => {
      if (
        !writeFormation ||
        viewMode === "view" ||
        stageInteractionsEnabled === false ||
        playbackOrPreview
      )
        return;
      const uniq = [...new Set(ids.filter(Boolean))];
      if (uniq.length === 0) return;
      const fid = formationIdForWrites;
      const idSet = new Set(uniq);
      /** フォーメーション順を保った複製元 */
      const snapshots = writeFormation.dancers.filter((d) => idSet.has(d.id));
      if (snapshots.length === 0) return;
      const clones: DancerSpot[] = snapshots.map((d) => {
        const nid = crypto.randomUUID();
        const base = (d.label || "?").trim() || "?";
        const label = base.length <= 12 ? `${base}′` : `${base.slice(0, 11)}′`;
        return {
          ...d,
          id: nid,
          label,
          xPct: round2(
            clamp(
              d.xPct + 2.5,
              DANCER_STAGE_POSITION_PCT_LO,
              DANCER_STAGE_POSITION_PCT_HI,
            ),
          ),
          yPct: round2(
            clamp(
              d.yPct + 2.5,
              DANCER_STAGE_POSITION_PCT_LO,
              DANCER_STAGE_POSITION_PCT_HI,
            ),
          ),
          crewMemberId: undefined,
          markerBadge: undefined,
        };
      });
      const newIds = clones.map((c) => c.id);
      setProject((p) => ({
        ...p,
        formations: p.formations.map((f) => {
          if (f.id !== fid) return f;
          let dancers: DancerSpot[];
          if (placement === "after") {
            let insertAt = -1;
            for (let i = 0; i < f.dancers.length; i++) {
              if (idSet.has(f.dancers[i]!.id)) insertAt = i;
            }
            if (insertAt < 0) {
              dancers = [...f.dancers, ...clones];
            } else {
              dancers = [
                ...f.dancers.slice(0, insertAt + 1),
                ...clones,
                ...f.dancers.slice(insertAt + 1),
              ];
            }
          } else {
            dancers = [...f.dancers, ...clones];
          }
          return {
            ...f,
            dancers,
            confirmedDancerCount: dancers.length,
          };
        }),
      }));
      setSelectedDancerIds(newIds);
      setStageContextMenu(null);
      const originalIds = snapshots.map((d) => d.id);
      showAppToast({
        kind: "success",
        title: t("toast.dancersDuplicated", { n: newIds.length }),
        action: {
          label: t("toast.undo"),
          onAction: () => {
            setProject((p) => removeDuplicatedDancers(p, fid, newIds));
            setSelectedDancerIds(originalIds);
          },
        },
      });
    },
    [
      writeFormation,
      formationIdForWrites,
      setProject,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
      setSelectedDancerIds,
      t,
    ],
  );

  const clipboardSpots = useDancerClipboardStore((s) => s.spots);
  const canWriteStage =
    !!writeFormation &&
    viewMode !== "view" &&
    stageInteractionsEnabled !== false &&
    !playbackOrPreview;

  const copySelectedMembers = useCallback(() => {
    if (!writeFormation) return;
    const idSet = new Set(selectedDancerIds);
    const spots = writeFormation.dancers.filter((d) => idSet.has(d.id));
    if (spots.length === 0) return;
    useDancerClipboardStore.getState().setSpots(spots);
    showAppToast({
      kind: "success",
      title: `${dancerClipboardLabel(spots)} をコピーしました`,
      description:
        "前のキューを選び、舞台を右クリックして「ここに貼り付け」で置けます。",
    });
  }, [writeFormation, selectedDancerIds]);

  const previousCue = useMemo(
    () => previousCueOf(project, editCueId),
    [project, editCueId]
  );

  const pasteMembersToPreviousCue = useCallback(() => {
    if (!canWriteStage || !previousCue || clipboardSpots.length === 0) return;
    const { project: next } = pasteDancersIntoCue(project, {
      formationId: previousCue.formationId,
      cueId: previousCue.id,
      spots: clipboardSpots,
    });
    setProject(next);
    showAppToast({
      kind: "success",
      title: `前のキューに ${dancerClipboardLabel(clipboardSpots)} を貼り付けました`,
      description: "同じ位置に置いています。必要なら前のキューで袖などへ動かしてください。",
    });
  }, [canWriteStage, previousCue, clipboardSpots, project, setProject]);

  const pasteMembersAtMenuPoint = useCallback(() => {
    if (!canWriteStage || clipboardSpots.length === 0) return;
    const point = stageContextMenu ?? stageLightMenuPointRef.current;
    const floor = stageMainFloorRef.current;
    let at: { xPct: number; yPct: number } | null = null;
    if (floor && point) {
      const r = floor.getBoundingClientRect();
      if (r.width > 1 && r.height > 1) {
        at = {
          xPct: ((point.clientX - r.left) / r.width) * 100,
          yPct: ((point.clientY - r.top) / r.height) * 100,
        };
      }
    }
    const { project: next, pastedIds } = pasteDancersIntoCue(project, {
      formationId: formationIdForWrites,
      cueId: editCueId,
      spots: clipboardSpots,
      at,
    });
    setProject(next);
    setSelectedDancerIds(pastedIds);
  }, [
    canWriteStage,
    clipboardSpots,
    project,
    formationIdForWrites,
    editCueId,
    setProject,
    stageContextMenu,
  ]);

  /**
   * 範囲選択でまとめた複数ダンサーを一括で削除する。
   * ゴミ箱へ群ドロップしたときに使う。
   */
  const removeDancersByIds = useCallback(
    (dancerIds: string[]) => {
      if (
        !writeFormation ||
        viewMode === "view" ||
        stageInteractionsEnabled === false ||
        dancerIds.length === 0
      )
        return;
      const removeSet = new Set(dancerIds);
      const run = (scope: MemberDeleteScope) => {
        setProject((p) =>
          removeMembersFromStage(p, {
            formationId: formationIdForWrites,
            cueId: editCueId,
            dancerIds,
            scope,
          }),
        );
        setSelectedDancerIds((ids) =>
          removeDancersFromSelection(ids, removeSet),
        );
        setDancerQuickEditId((id) =>
          id != null && removeSet.has(id) ? null : id,
        );
        setStageContextMenu(null);
        setMemberDeletePending(null);
      };
      if (shouldConfirmMemberDeleteScope(project)) {
        const first = writeFormation.dancers.find((d) => removeSet.has(d.id));
        setMemberDeletePending({
          dancerIds: [...dancerIds],
          formationId: formationIdForWrites,
          label: dancerIds.length === 1 ? first?.label : undefined,
        });
        return;
      }
      run("cue");
    },
    [
      writeFormation,
      formationIdForWrites,
      editCueId,
      setProject,
      viewMode,
      stageInteractionsEnabled,
      project,
    ],
  );

  const handleDeleteSelectedDancers = useCallback(() => {
    if (
      viewMode === "view" ||
      playbackOrPreview ||
      stageInteractionsEnabled === false ||
      selectedDancerIds.length === 0
    ) {
      return;
    }
    removeDancersByIds([...selectedDancerIds]);
  }, [
    viewMode,
    playbackOrPreview,
    stageInteractionsEnabled,
    selectedDancerIds,
    removeDancersByIds,
  ]);

  const removeSetPieceById = useCallback(
    (pieceId: string) => {
      if (
        !writeFormation ||
        viewMode === "view" ||
        stageInteractionsEnabled === false
      )
        return;
      updateActiveFormation((f) => ({
        ...f,
        setPieces: (f.setPieces ?? []).filter((x) => x.id !== pieceId),
      }));
      setSelectedSetPieceId((id) => (id === pieceId ? null : id));
      setStageContextMenu(null);
    },
    [writeFormation, updateActiveFormation, viewMode, stageInteractionsEnabled],
  );

  const handlePointerDownSetPiece = useCallback(
    (e: ReactPointerEvent, piece: SetPiece) => {
      if (e.button !== 0) return;
      if (!setPiecesEditable) return;
      setSelectedSetPieceId(piece.id);
      e.stopPropagation();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      const el = getSetPieceCoordRoot(
        piece,
        stageMainFloorRef.current,
        viewportTextOverlayRoot,
      );
      if (!el) return;
      const r = el.getBoundingClientRect();
      const leftPx = r.left + (piece.xPct / 100) * r.width;
      const topPx = r.top + (piece.yPct / 100) * r.height;
      setPieceDragRef.current = {
        mode: "move",
        pieceId: piece.id,
        offsetXPx: e.clientX - leftPx,
        offsetYPx: e.clientY - topPx,
      };
    },
    [setPiecesEditable, stageMainFloorRef, viewportTextOverlayRoot],
  );

  const handlePointerDownSetPieceResize = useCallback(
    (e: ReactPointerEvent, piece: SetPiece, handle: SetPieceResizeHandle) => {
      if (e.button !== 0) return;
      if (!setPiecesEditable) return;
      e.stopPropagation();
      e.preventDefault();
      setSelectedSetPieceId(piece.id);
      const el = getSetPieceCoordRoot(
        piece,
        stageMainFloorRef.current,
        viewportTextOverlayRoot,
      );
      if (!el) return;
      const r = el.getBoundingClientRect();
      setPieceDragRef.current = {
        mode: "resize",
        pieceId: piece.id,
        handle,
        start: {
          xPct: piece.xPct,
          yPct: piece.yPct,
          wPct: piece.wPct,
          hPct: piece.hPct,
        },
        startClientX: e.clientX,
        startClientY: e.clientY,
        floorWpx: r.width,
        floorHpx: r.height,
      };
    },
    [setPiecesEditable, stageMainFloorRef, viewportTextOverlayRoot],
  );

  const handlePointerDownSetPieceRotate = useCallback(
    (e: ReactPointerEvent, piece: SetPiece) => {
      if (e.button !== 0) return;
      if (!setPiecesEditable) return;
      e.stopPropagation();
      e.preventDefault();
      setSelectedSetPieceId(piece.id);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      const el = getSetPieceCoordRoot(
        piece,
        stageMainFloorRef.current,
        viewportTextOverlayRoot,
      );
      if (!el) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + ((piece.xPct + piece.wPct / 2) / 100) * r.width;
      const cy = r.top + ((piece.yPct + piece.hPct / 2) / 100) * r.height;
      const startPointerRad = Math.atan2(e.clientY - cy, e.clientX - cx);
      setPieceDragRef.current = {
        mode: "rotate",
        pieceId: piece.id,
        startRotationDeg: setPieceRotationDegDisplay(piece),
        startPointerRad,
        centerClientX: cx,
        centerClientY: cy,
      };
    },
    [setPiecesEditable, stageMainFloorRef, viewportTextOverlayRoot],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)
        return;
      if (t instanceof HTMLElement && t.isContentEditable) return;
      if (!setPiecesEditable) return;

      const removeFloorTextById = (id: string) => {
        const isGlobal = (globalFloorMarkup ?? []).some((x) => x.id === id);
        if (isGlobal) {
          removeGlobalFloorMarkupById?.(id);
        } else {
          removeFloorMarkupById(id);
        }
      };

      if (selectedFloorTextIds.length > 0) {
        e.preventDefault();
        for (const id of selectedFloorTextIds) {
          removeFloorTextById(id);
        }
        setSelectedFloorTextIds([]);
        setSelectedFloorTextId(null);
        setFloorTextEditId(null);
        setFloorTextInlineRect(null);
        return;
      }

      const floorTextTargetId = selectedFloorTextId ?? floorTextEditId;
      if (floorTextTargetId) {
        e.preventDefault();
        removeFloorTextById(floorTextTargetId);
        setSelectedFloorTextId(null);
        setFloorTextEditId(null);
        setFloorTextInlineRect(null);
        return;
      }

      if (!selectedSetPieceId) return;
      e.preventDefault();
      removeSetPieceById(selectedSetPieceId);
      setSelectedSetPieceId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    selectedSetPieceId,
    selectedFloorTextId,
    selectedFloorTextIds,
    floorTextEditId,
    setPiecesEditable,
    removeSetPieceById,
    removeFloorMarkupById,
    removeGlobalFloorMarkupById,
    globalFloorMarkup,
  ]);

  const setTrashHotIfChanged = useCallback((v: boolean) => {
    if (trashHotRef.current === v) return;
    trashHotRef.current = v;
    setTrashHot(v);
  }, []);

  const hitTrashDropZone = useCallback((_clientX: number, _clientY: number) => {
    return false;
  }, []);

  const quantizeCoord = useCallback(
    (v: number, axis: "x" | "y", mode: StageDancerSnapMode) => {
      const c = clamp(
        v,
        DANCER_STAGE_POSITION_PCT_LO,
        DANCER_STAGE_POSITION_PCT_HI,
      );
      if (mode === "free" || !snapGrid) return round2(c);
      if (mmSnapGrid) {
        const base = axis === "x" ? mmSnapGrid.stepXPct : mmSnapGrid.stepYPct;
        const useStep = mode === "fine" ? Math.max(0.05, base / 4) : base;
        return round2(
          clamp(
            Math.round(c / useStep) * useStep,
            DANCER_STAGE_POSITION_PCT_LO,
            DANCER_STAGE_POSITION_PCT_HI,
          ),
        );
      }
      const step = mode === "fine" ? Math.max(0.25, gridStep / 4) : gridStep;
      return round2(
        clamp(
          Math.round(c / step) * step,
          DANCER_STAGE_POSITION_PCT_LO,
          DANCER_STAGE_POSITION_PCT_HI,
        ),
      );
    },
    [snapGrid, gridStep, mmSnapGrid],
  );

  const pointerToPctInRoot = useCallback(
    (
      rootEl: HTMLElement,
      clientX: number,
      clientY: number,
      shiftKey: boolean,
      /** ダンサー印のドラッグ時のみ true。大道具の移動では false のまま。 */
      snapHorizontalCenter50mm = false,
      /** CSS回転されたダンサー座標だけ、画面座標から逆変換する。 */
      rotationDeg = 0,
    ) => {
      const r = rootEl.getBoundingClientRect();
      if (r.width < 1e-6 || r.height < 1e-6) return null;
      const point = screenPctToStagePct(
        {
          xPct: ((clientX - r.left) / r.width) * 100,
          yPct: ((clientY - r.top) / r.height) * 100,
        },
        rotationDeg,
      );
      const { xPct, yPct } = point;
      /**
       * 縦線・横線は表示専用。立ち位置／印のドラッグは常に free（格子へ引っ張らない）。
       * 大道具リサイズ等の snapDim は別経路のまま。
       */
      let snappedX = quantizeCoord(xPct, "x", "free");
      const snappedY = quantizeCoord(yPct, "y", "free");
      /**
       * ダンサー移動の 5cm 格子吸着は行わない（補助線のみ。Alt+矢印の 5cm は別経路）。
       * 互換のため引数は残すが、呼び出し側は常に false。
       */
      const widthMm = stageResizeDraft?.stageWidthMm ?? stageWidthMm ?? null;
      if (
        snapHorizontalCenter50mm &&
        !shiftKey &&
        typeof widthMm === "number" &&
        widthMm > 0
      ) {
        snappedX = snapXPctToCenterDistanceMmGrid(snappedX, widthMm, 50);
      }
      return { xPct: snappedX, yPct: snappedY };
    },
    [quantizeCoord, stageWidthMm, stageResizeDraft?.stageWidthMm],
  );

  const pxToPct = useCallback(
    (
      clientX: number,
      clientY: number,
      shiftKey: boolean,
      snapHorizontalCenter50mm = false,
    ) => {
      const el = stageMainFloorRef.current;
      if (!el) return null;
      return pointerToPctInRoot(
        el,
        clientX,
        clientY,
        shiftKey,
        snapHorizontalCenter50mm,
        rot,
      );
    },
    [pointerToPctInRoot, rot],
  );

  /**
   * 現在のダンサー一覧を pointermove ハンドラから参照するための ref。
   * displayDancers が変わるたびに更新する。useCallback の deps を増やさずに済む。
   */
  const displayDancersSnapRef = useRef(displayDancers);
  useEffect(() => {
    displayDancersSnapRef.current = displayDancers;
  });

  /**
   * ドラッグ中、センター線（x=50 / y=50）や他ダンサーの x/y に
   * ぴったり近いときだけ補助線を出し、その線へ軽く吸い付かせる。
   *
   * @param xPct       現在の x（％）
   * @param yPct       現在の y（％）
   * @param excludeIds ドラッグ中のダンサー自身（ガイド候補から除外）
   * @param strong     Shift 等で一時的にガイドを消したい場合は false
   */
  const computeAlignmentSnap = useCallback(
    (
      xPct: number,
      yPct: number,
      excludeIds: ReadonlySet<string>,
      strong: boolean,
    ): {
      xPct: number;
      yPct: number;
      guideX: number | null;
      guideY: number | null;
    } => {
      if (!strong) {
        return { xPct, yPct, guideX: null, guideY: null };
      }
      const peerX: number[] = [];
      const peerY: number[] = [];
      for (const d of displayDancersSnapRef.current) {
        if (excludeIds.has(d.id)) continue;
        peerX.push(d.xPct);
        peerY.push(d.yPct);
      }
      const aligned = resolveAlignmentGuidesWithSnap(
        xPct,
        yPct,
        peerX,
        peerY,
      );
      return {
        xPct: round2(aligned.xPct),
        yPct: round2(aligned.yPct),
        guideX: aligned.guideX,
        guideY: aligned.guideY,
      };
    },
    [],
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = setPieceDragRef.current;
      if (!d) return;
      if (d.mode === "move") {
        const piece = writeFormation?.setPieces?.find(
          (x) => x.id === d.pieceId,
        );
        const root = piece
          ? getSetPieceCoordRoot(
              piece,
              stageMainFloorRef.current,
              viewportTextOverlayRoot,
            )
          : stageMainFloorRef.current;
        if (!root) return;
        const next = pointerToPctInRoot(
          root,
          e.clientX - d.offsetXPx,
          e.clientY - d.offsetYPx,
          e.shiftKey,
        );
        if (!next) return;
        updateActiveFormation((f) => {
          const pieces = [...(f.setPieces ?? [])];
          const idx = pieces.findIndex((x) => x.id === d.pieceId);
          if (idx < 0) return f;
          const p = pieces[idx];
          // ステージ外への配置を許可（上下左右に最大200%まで）
          const nx = clamp(next.xPct, -200, 200);
          const ny = clamp(next.yPct, -200, 200);
          pieces[idx] = { ...p, xPct: round2(nx), yPct: round2(ny) };
          return { ...f, setPieces: pieces };
        });
        return;
      }
      if (d.mode === "rotate") {
        const ang = Math.atan2(
          e.clientY - d.centerClientY,
          e.clientX - d.centerClientX,
        );
        let deltaDeg = ((ang - d.startPointerRad) * 180) / Math.PI;
        let rawRot = d.startRotationDeg + deltaDeg;
        if (e.shiftKey) {
          const step = 15;
          rawRot = Math.round(rawRot / step) * step;
        }
        updateActiveFormation((f) => {
          const pieces = [...(f.setPieces ?? [])];
          const idx = pieces.findIndex((x) => x.id === d.pieceId);
          if (idx < 0) return f;
          const p = pieces[idx];
          pieces[idx] = { ...p, rotationDeg: round2(rawRot) };
          return { ...f, setPieces: pieces };
        });
        return;
      }
      const dxPct = ((e.clientX - d.startClientX) / d.floorWpx) * 100;
      const dyPct = ((e.clientY - d.startClientY) / d.floorHpx) * 100;
      // リサイズ: サイズのスナップのみ（位置のクランプは外してステージ外配置を許可）
      const snapDim = (axis: "x" | "y", v: number) => {
        let c = v; // clamp 撤廃 — ステージ外配置を許可
        if (!snapGrid) return round2(c);
        if (mmSnapGrid) {
          const base = axis === "x" ? mmSnapGrid.stepXPct : mmSnapGrid.stepYPct;
          const step = e.shiftKey ? Math.max(0.05, base / 4) : base;
          c = Math.round(c / step) * step;
          return round2(c);
        }
        const step = e.shiftKey ? Math.max(0.25, gridStep / 4) : gridStep;
        c = Math.round(c / step) * step;
        return round2(c);
      };
      const raw = applySetPieceResizePct(
        d.handle,
        d.start.xPct,
        d.start.yPct,
        d.start.wPct,
        d.start.hPct,
        dxPct,
        dyPct,
      );
      let xPct = snapDim("x", raw.xPct);
      let yPct = snapDim("y", raw.yPct);
      let wPct = snapDim("x", raw.wPct);
      let hPct = snapDim("y", raw.hPct);
      wPct = Math.max(MIN_SET_PIECE_W_PCT, wPct);
      hPct = Math.max(MIN_SET_PIECE_H_PCT, hPct);
      xPct = clamp(xPct, -200, 200);
      yPct = clamp(yPct, -200, 200);
      updateActiveFormation((f) => {
        const pieces = [...(f.setPieces ?? [])];
        const idx = pieces.findIndex((x) => x.id === d.pieceId);
        if (idx < 0) return f;
        const p = pieces[idx];
        pieces[idx] = {
          ...p,
          xPct,
          yPct,
          wPct,
          hPct,
        };
        return { ...f, setPieces: pieces };
      });
    };
    const onUp = () => {
      setPieceDragRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [
    pointerToPctInRoot,
    snapGrid,
    gridStep,
    updateActiveFormation,
    mmSnapGrid,
    writeFormation?.setPieces,
    viewportTextOverlayRoot,
  ]);

  const handlePointerDownDancer = useCallback(
    (e: ReactPointerEvent, dancerId: string, xPct: number, yPct: number) => {
      if (e.button !== 0) return;
      if (dancerQuickEditId) return;
      if (
        viewMode === "view" ||
        playbackDancers ||
        previewDancers ||
        !stageInteractionsEnabled
      )
        return;
      if (shapePreviewKeyRef.current) {
        setShapePreviewById(null);
        setDepthPreviewById(null);
        setDepthPreviewPair(null);
        shapePreviewKeyRef.current = "";
      }
      if (e.altKey && stageMainFloorRef.current) {
        const floor = stageMainFloorRef.current;
        const stack = document
          .elementsFromPoint(e.clientX, e.clientY)
          .filter(
            (n): n is HTMLElement =>
              n instanceof HTMLElement &&
              typeof n.dataset.dancerId === "string" &&
              n.dataset.dancerId !== "" &&
              floor.contains(n),
          )
          .map((n) => n.dataset.dancerId!);
        const uniq = [...new Set(stack)];
        if (uniq.length > 1) {
          const next = pickNextDancerInStack(uniq, dancerId);
          if (next != null) {
            setSelectedDancerIds(replaceSelectionWithSingle(next));
            e.preventDefault();
            e.stopPropagation();
            return;
          }
        }
      }
      e.stopPropagation();

      /** Shift / Cmd / Ctrl クリックは「追加選択のトグル」だけで、ドラッグは始めない */
      const toggleOnly = e.shiftKey || e.metaKey || e.ctrlKey;
      let nextSelection: string[];
      if (toggleOnly) {
        setSelectedDancerIds((ids) =>
          toggleDancerAdditiveSelection(ids, dancerId),
        );
        return;
      }
      if (selectedDancerIds.includes(dancerId)) {
        /** すでに選択中 → 現在の選択を保ったまま、その全員をドラッグで一括移動 */
        nextSelection = selectedDancerIds;
      } else {
        /** 未選択のダンサーを押した場合はその 1 人だけ選択しなおす */
        nextSelection = replaceSelectionWithSingle(dancerId);
        setSelectedDancerIds(nextSelection);
      }

      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      const el = stageMainFloorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const screenPoint = stagePctToScreenPct({ xPct, yPct }, rot);
      const cx = r.left + (screenPoint.xPct / 100) * r.width;
      const cy = r.top + (screenPoint.yPct / 100) * r.height;
      const touchClearance =
        e.pointerType === "touch" || e.pointerType === "pen"
          ? TOUCH_DANCER_FINGER_CLEARANCE_PX
          : 0;
      if (nextSelection.length <= 1) {
        dragRef.current = {
          dancerId,
          offsetXPx: e.clientX - cx,
          /** タッチでは指の上にマーカーが来るよう Y オフセットを足す */
          offsetYPx: e.clientY - cy + touchClearance,
          startXPct: xPct,
          startYPct: yPct,
        };
        setDragGhostById(new Map([[dancerId, { xPct, yPct }]]));
        onGestureHistoryBegin?.();
        return;
      }
      /** 複数選択の一括移動: 各ダンサーの初期位置を覚えておき、差分だけ一斉に動かす */
      const dancers = writeFormation?.dancers ?? activeFormation?.dancers ?? [];
      const startPositions = new Map<string, { xPct: number; yPct: number }>();
      for (const id of nextSelection) {
        const d = dancers.find((x) => x.id === id);
        if (d) startPositions.set(id, { xPct: d.xPct, yPct: d.yPct });
      }
      groupDragRef.current = {
        mode: "move",
        ids: nextSelection,
        startPositions,
        startClientX: e.clientX,
        startClientY: e.clientY,
        floorWpx: r.width,
        floorHpx: r.height,
      };
      setBulkHideDancerGlyphs(true);
      setDragGhostById(new Map(startPositions));
      onGestureHistoryBegin?.();
    },
    [
      dancerQuickEditId,
      viewMode,
      playbackDancers,
      previewDancers,
      stageInteractionsEnabled,
      stageMainFloorRef,
      selectedDancerIds,
      setSelectedDancerIds,
      writeFormation,
      activeFormation,
      onGestureHistoryBegin,
      setDragGhostById,
      setBulkHideDancerGlyphs,
      rot,
    ],
  );

  /** 複数選択の bounding box リサイズ開始 */
  const handlePointerDownGroupBoxHandle = useCallback(
    (
      e: ReactPointerEvent,
      handle: GroupBoxHandle,
      startBox: { x0: number; y0: number; x1: number; y1: number },
    ) => {
      if (e.button !== 0) return;
      if (
        viewMode === "view" ||
        playbackDancers ||
        previewDancers ||
        !stageInteractionsEnabled
      )
        return;
      if (selectedDancerIds.length < 2) return;
      if (shapePreviewKeyRef.current) {
        setShapePreviewById(null);
        setDepthPreviewById(null);
        setDepthPreviewPair(null);
        shapePreviewKeyRef.current = "";
      }
      e.stopPropagation();
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      const el = stageMainFloorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dancers = writeFormation?.dancers ?? activeFormation?.dancers ?? [];
      const startPositions = new Map<string, { xPct: number; yPct: number }>();
      for (const id of selectedDancerIds) {
        const d = dancers.find((x) => x.id === id);
        if (d) startPositions.set(id, { xPct: d.xPct, yPct: d.yPct });
      }
      groupDragRef.current = {
        mode: "scale",
        handle,
        ids: [...selectedDancerIds],
        startBox: { ...startBox },
        startPositions,
        startClientX: e.clientX,
        startClientY: e.clientY,
        floorWpx: r.width,
        floorHpx: r.height,
      };
      setBulkHideDancerGlyphs(true);
      onGestureHistoryBegin?.();
    },
    [
      viewMode,
      playbackDancers,
      previewDancers,
      stageInteractionsEnabled,
      selectedDancerIds,
      stageMainFloorRef,
      writeFormation,
      activeFormation,
      onGestureHistoryBegin,
      setBulkHideDancerGlyphs,
    ],
  );

  /**
   * 代表ダンサーの右下ハンドル → 選択中のダンサー全員の○サイズ（px）を変える。
   * 複数選択時は基準直径＋差分の同一直径を全員に適用する（名下フォントは青ハンドル）。
   */
  const handlePointerDownMarkerResize = useCallback(
    (e: ReactPointerEvent) => {
      if (e.button !== 0) return;
      if (
        viewMode === "view" ||
        playbackDancers ||
        previewDancers ||
        !stageInteractionsEnabled
      )
        return;
      if (selectedDancerIds.length < 1) return;
      e.stopPropagation();
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      const dancers = writeFormation?.dancers ?? activeFormation?.dancers ?? [];
      const startSizes = new Map<string, number>();
      for (const id of selectedDancerIds) {
        const d = dancers.find((x) => x.id === id);
        if (!d) continue;
        const cur =
          typeof d.sizePx === "number" && Number.isFinite(d.sizePx)
            ? Math.round(d.sizePx)
            : Math.round(baseMarkerPx / narrowFloorScale);
        startSizes.set(id, cur);
      }
      if (startSizes.size === 0) return;
      let anchorSizePx = 0;
      for (const v of startSizes.values()) {
        anchorSizePx = Math.max(anchorSizePx, v);
      }
      if (!(anchorSizePx > 0)) anchorSizePx = baseMarkerPx;
      markerResizeRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        startSizes,
        ids: [...selectedDancerIds],
        anchorSizePx,
      };
      setMarkerDiamDraft(new Map(startSizes));
    },
    [
      viewMode,
      playbackDancers,
      previewDancers,
      stageInteractionsEnabled,
      selectedDancerIds,
      writeFormation,
      activeFormation,
      baseMarkerPx,
      narrowFloorScale,
      setMarkerDiamDraft,
    ],
  );

  /** 選択範囲左上の青ハンドル → 名下フォントサイズ（○とは独立） */
  const handlePointerDownNameBelowFontResize = useCallback(
    (e: ReactPointerEvent) => {
      if (e.button !== 0) return;
      if (
        viewMode === "view" ||
        playbackDancers ||
        previewDancers ||
        !stageInteractionsEnabled ||
        !dancerLabelBelow
      )
        return;
      if (selectedDancerIds.length < 1) return;
      e.stopPropagation();
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      const dancers = writeFormation?.dancers ?? activeFormation?.dancers ?? [];
      const startFonts = new Map<string, number>();
      for (const id of selectedDancerIds) {
        const d = dancers.find((x) => x.id === id);
        if (!d) continue;
        const markerPx = effectiveMarkerPx(d);
        startFonts.set(id, resolveNameBelowFontPx(d, markerPx));
      }
      if (startFonts.size === 0) return;
      let anchorFontPx = 0;
      for (const v of startFonts.values()) {
        anchorFontPx = Math.max(anchorFontPx, v);
      }
      if (!(anchorFontPx > 0)) {
        const anchorDancer = dancers.find((x) => x.id === selectedDancerIds[0]);
        anchorFontPx = defaultNameBelowFontPx(
          stableDancerMarkerPxForNameFont(
            anchorDancer ?? { sizePx: undefined },
            project.dancerMarkerDiameterPx,
          ),
        );
      }
      nameBelowFontResizeRef.current = {
        startClientY: e.clientY,
        startFonts,
        ids: [...selectedDancerIds],
        anchorFontPx,
      };
      setNameBelowFontDraft(new Map(startFonts));
    },
    [
      viewMode,
      playbackDancers,
      previewDancers,
      stageInteractionsEnabled,
      dancerLabelBelow,
      selectedDancerIds,
      writeFormation,
      activeFormation,
      effectiveMarkerPx,
      resolveNameBelowFontPx,
      project.dancerMarkerDiameterPx,
    ],
  );

  /**
   * 回転ハンドル：1 人は印まわりのハンドルで向きのみ。2 人以上は枠下のグループハンドルで位置＋向きを剛体回転。
   */
  const handlePointerDownMarkerRotate = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      if (
        viewMode === "view" ||
        playbackDancers ||
        previewDancers ||
        !stageInteractionsEnabled
      )
        return;
      if (selectedDancerIds.length < 1) return;
      if (shapePreviewKeyRef.current) {
        setShapePreviewById(null);
        setDepthPreviewById(null);
        setDepthPreviewPair(null);
        shapePreviewKeyRef.current = "";
      }
      e.stopPropagation();
      e.preventDefault();
      const rotateHandleEl = e.currentTarget;
      const floorEl = stageMainFloorRef.current;
      if (!floorEl) return;
      const rect = floorEl.getBoundingClientRect();
      const dancers = writeFormation?.dancers ?? activeFormation?.dancers ?? [];
      let centerClientX: number;
      let centerClientY: number;
      const groupRigid = selectedDancerIds.length >= 2 && selectionBox != null;
      if (groupRigid) {
        const cxPct = (selectionBox!.x0 + selectionBox!.x1) / 2;
        const cyPct = (selectionBox!.y0 + selectionBox!.y1) / 2;
        centerClientX = rect.left + (cxPct / 100) * rect.width;
        centerClientY = rect.top + (cyPct / 100) * rect.height;
      } else {
        const primaryId = selectedDancerIds[0]!;
        const primary = dancers.find((x) => x.id === primaryId);
        if (!primary) return;
        centerClientX = rect.left + (primary.xPct / 100) * rect.width;
        centerClientY = rect.top + (primary.yPct / 100) * rect.height;
      }
      /**
       * クリック位置ではなく回転マーク（ボタン）の幾何中心からの角度を基準にする。
       * マーク内の多少のズレで 45° グリッドやガイドの基準が歪まないようにする。
       */
      const hr = rotateHandleEl.getBoundingClientRect();
      const handleCenterX = hr.left + hr.width / 2;
      const handleCenterY = hr.top + hr.height / 2;
      const startPointerAngle = Math.atan2(
        handleCenterY - centerClientY,
        handleCenterX - centerClientX,
      );
      const startFacings = new Map<string, number>();
      const startPositions = new Map<string, { xPct: number; yPct: number }>();
      for (const id of selectedDancerIds) {
        const d = dancers.find((x) => x.id === id);
        if (!d) continue;
        const cur =
          typeof d.facingDeg === "number" && Number.isFinite(d.facingDeg)
            ? d.facingDeg
            : 0;
        startFacings.set(id, normalizeDancerFacingDeg(cur));
        if (groupRigid) {
          startPositions.set(id, { xPct: d.xPct, yPct: d.yPct });
        }
      }
      if (startFacings.size === 0) return;
      try {
        rotateHandleEl.setPointerCapture(e.pointerId);
      } catch {
        /* capture 不可時も window の pointermove で回転は継続 */
      }
      markerRotateRef.current = {
        centerClientX,
        centerClientY,
        startPointerAngle,
        startFacings,
        ids: [...selectedDancerIds],
        mode: groupRigid ? "groupRigid" : "facing",
        ...(groupRigid ? { startPositions } : {}),
      };
      const initFacing = new Map(startFacings);
      markerFacingDraftRef.current = initFacing;
      setMarkerFacingDraft(initFacing);
      if (groupRigid) {
        const initPos = new Map(startPositions);
        markerGroupPosDraftRef.current = initPos;
        setMarkerGroupPosDraft(initPos);
        setBulkHideDancerGlyphs(true);
        setGroupRotateGuideDeltaDeg(0);
      } else {
        markerGroupPosDraftRef.current = null;
        setMarkerGroupPosDraft(null);
        setBulkHideDancerGlyphs(false);
        setGroupRotateGuideDeltaDeg(null);
      }
    },
    [
      viewMode,
      playbackDancers,
      previewDancers,
      stageInteractionsEnabled,
      selectedDancerIds,
      selectionBox,
      stageMainFloorRef,
      writeFormation,
      activeFormation,
      setMarkerFacingDraft,
      setMarkerGroupPosDraft,
      setBulkHideDancerGlyphs,
      setGroupRotateGuideDeltaDeg,
    ],
  );

  /** 空ステージを押したら範囲選択を始める（および選択のクリア） */
  const handlePointerDownFloor = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      if (
        viewMode === "view" ||
        playbackDancers ||
        previewDancers ||
        !stageInteractionsEnabled
      )
        return;
      /** ダンサー／大道具／ハンドル以外の床面のときだけ反応（削除ゴミ箱は画面端オーバーレイ） */
      const target = e.target as HTMLElement;
      if (target.closest("[data-dancer-id]")) return;
      if (target.closest("[data-set-piece-id]")) return;
      if (target.closest("[data-group-box-handle]")) return;
      if (target.closest("[data-group-selection-menu-handle]")) return;
      if (target.closest("[data-dancer-context-toolbar]")) return;
      if (target.closest("[data-name-below-font-handle]")) return;
      if (target.closest("[data-dancer-delete-handle]")) return;
      if (target.closest("[data-selection-cancel-handle]")) return;
      if (target.closest("[data-group-rotate-handle]")) return;
      if (target.closest("[data-marker-resize-handle]")) return;
      if (target.closest("[data-marker-rotate-handle]")) return;
      const el = stageMainFloorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const xPct = ((e.clientX - r.left) / r.width) * 100;
      const yPct = ((e.clientY - r.top) / r.height) * 100;

      if (
        floorTextPlaceSession &&
        !floorTextPlaceSession.editTargetId &&
        onFloorTextPlaceSessionChange &&
        setPiecesEditable &&
        writeFormation
      ) {
        if (target.closest("[data-floor-markup]")) return;
        if (target.closest("[data-floor-text-place-preview]")) return;
        e.preventDefault();
        e.stopPropagation();
        if (viewportTextOverlayRoot) {
          const rr = viewportTextOverlayRoot.getBoundingClientRect();
          const vx = ((e.clientX - rr.left) / rr.width) * 100;
          const vy = ((e.clientY - rr.top) / rr.height) * 100;
          onFloorTextPlaceSessionChange({
            ...floorTextPlaceSession,
            xPct: round2(vx),
            yPct: round2(vy),
          });
        } else {
          onFloorTextPlaceSessionChange({
            ...floorTextPlaceSession,
            xPct: round2(xPct),
            yPct: round2(yPct),
          });
        }
        return;
      }

      if (setPiecesEditable && writeFormation && floorMarkupTool === "text") {
        if (target.closest("[data-floor-markup]")) return;
        e.preventDefault();
        e.stopPropagation();
        const fs = Math.round(clamp(floorTextDraft.fontSizePx, 8, 56));
        const fw =
          Math.round(clamp(floorTextDraft.fontWeight, 300, 900) / 50) * 50;
        if (floorTextEditId) {
          const col = floorTextDraftColorHex(floorTextDraft.color);
          const fam =
            (floorTextDraft.fontFamily ?? "").trim() || FLOOR_TEXT_DEFAULT_FONT;
          // グローバルテキストか formation テキストかを判定
          const isGlobalEdit = (globalFloorMarkup ?? []).some(
            (x) => x.id === floorTextEditId,
          );
          const editMk = isGlobalEdit
            ? (globalFloorMarkup ?? []).find(
                (x): x is StageFloorTextMarkup =>
                  x.id === floorTextEditId && x.kind === "text",
              )
            : writeFormation.floorMarkup?.find(
                (x): x is StageFloorTextMarkup =>
                  x.id === floorTextEditId && x.kind === "text",
              );
          const editLayer = editMk ? floorTextLayer(editMk) : "stage";
          const rr =
            editLayer === "screen" && viewportTextOverlayRoot
              ? viewportTextOverlayRoot.getBoundingClientRect()
              : r;
          const mx = clamp(((e.clientX - rr.left) / rr.width) * 100, 0, 100);
          const my = clamp(((e.clientY - rr.top) / rr.height) * 100, 0, 100);
          if (isGlobalEdit && onUpdateGlobalFloorMarkup) {
            onUpdateGlobalFloorMarkup((prev) =>
              prev.map((m) =>
                m.id === floorTextEditId && m.kind === "text"
                  ? {
                      ...m,
                      xPct: round2(mx),
                      yPct: round2(my),
                      fontSizePx: fs,
                      fontWeight: fw,
                      color: col,
                      fontFamily: fam,
                    }
                  : m,
              ),
            );
          } else {
            updateActiveFormation((f) => ({
              ...f,
              floorMarkup: (f.floorMarkup ?? []).map((m) =>
                m.id === floorTextEditId && m.kind === "text"
                  ? {
                      ...m,
                      xPct: round2(mx),
                      yPct: round2(my),
                      fontSizePx: fs,
                      fontWeight: fw,
                      color: col,
                      fontFamily: fam,
                    }
                  : m,
              ),
            }));
          }
          return;
        }
        const t = floorTextDraft.body.trim();
        if (!t) return;
        const col = floorTextDraftColorHex(floorTextDraft.color);
        const fam =
          (floorTextDraft.fontFamily ?? "").trim() || FLOOR_TEXT_DEFAULT_FONT;
        const root = viewportTextOverlayRoot;
        const newText: StageFloorTextMarkup = {
          kind: "text",
          id: crypto.randomUUID(),
          xPct: round2(xPct),
          yPct: round2(yPct),
          text: t.slice(0, 400),
          color: col,
          fontFamily: fam,
          scale: 1,
          fontSizePx: fs,
          fontWeight: fw,
          ...(floorTextDraft.bgColor ? { bgColor: floorTextDraft.bgColor } : {}),
          ...(floorTextDraft.textAlign && floorTextDraft.textAlign !== "left"
            ? { textAlign: floorTextDraft.textAlign }
            : {}),
          ...(floorTextDraft.scope === "formation" &&
          floorTextDraft.showDuringGaps === true
            ? { showDuringGaps: true as const }
            : {}),
        };
        if (root) {
          const rr = root.getBoundingClientRect();
          if (rr.width > 0 && rr.height > 0) {
            newText.layer = "screen";
            newText.xPct = round2(
              clamp(((e.clientX - rr.left) / rr.width) * 100, 0, 100),
            );
            newText.yPct = round2(
              clamp(((e.clientY - rr.top) / rr.height) * 100, 0, 100),
            );
          }
        }
        if (floorTextDraft.scope === "global" && onUpdateGlobalFloorMarkup) {
          onUpdateGlobalFloorMarkup((prev) => [...prev, newText]);
        } else {
          updateActiveFormation((f) => ({
            ...f,
            floorMarkup: [...(f.floorMarkup ?? []), newText],
          }));
        }
        setFloorTextDraft((d) => ({ ...d, body: "" }));
        setFloorTextEditId(null);
        return;
      }

      if (
        setPiecesEditable &&
        floorMarkupTool === "line" &&
        (floorLineScope === "global"
          ? Boolean(onUpdateGlobalFloorMarkup)
          : Boolean(writeFormation))
      ) {
        if (target.closest("[data-floor-markup]")) return;
        e.preventDefault();
        e.stopPropagation();
        beginFloorLineDraw(e.clientX, e.clientY, r);
        return;
      }

      if (floorMarkupTool === "erase") {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      const now = performance.now();
      const prevTap = floorDoubleTapRef.current;
      const isDoubleTap =
        prevTap != null &&
        now - prevTap.t <= STAGE_FLOOR_DOUBLE_TAP_MS &&
        Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) <=
          STAGE_FLOOR_DOUBLE_TAP_PX;
      floorDoubleTapRef.current = { t: now, x: e.clientX, y: e.clientY };

      if (isDoubleTap) {
        const dancers =
          writeFormation?.dancers ?? activeFormation?.dancers ?? [];
        const allIds = dancers.map((d) => d.id);
        if (allIds.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          marqueeSessionRef.current = null;
          setMarquee(null);
          setSelectedDancerIds(allIds);
          setSelectedSetPieceId(null);
          setTrashUiVisible(true);
          trashRevealActiveRef.current = true;
          floorDoubleTapRef.current = null;
          return;
        }
      }

      setSelectedFloorTextId(null);
      setSelectedFloorTextIds([]);
      setFloorTextInlineRect(null);

      const additive = e.shiftKey || e.metaKey || e.ctrlKey;

      marqueeSessionRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        startXPct: xPct,
        startYPct: yPct,
        floorWpx: r.width,
        floorHpx: r.height,
        additive,
        baseIds: additive ? [...selectedDancerIds] : [],
        movedPx: 0,
      };
      if (!additive) clearSelectedDancers();
      setSelectedSetPieceId(null);
    },
    [
      viewMode,
      playbackDancers,
      previewDancers,
      stageInteractionsEnabled,
      stageMainFloorRef,
      floorTextPlaceSession,
      onFloorTextPlaceSessionChange,
      setPiecesEditable,
      writeFormation,
      floorLineScope,
      onUpdateGlobalFloorMarkup,
      viewportTextOverlayRoot,
      floorMarkupTool,
      floorTextDraft,
      floorTextEditId,
      globalFloorMarkup,
      onUpdateGlobalFloorMarkup,
      updateActiveFormation,
      setFloorTextDraft,
      setFloorTextEditId,
      beginFloorLineDraw,
      setSelectedFloorTextId,
      setFloorTextInlineRect,
      marqueeSessionRef,
      selectedDancerIds,
      clearSelectedDancers,
      setSelectedSetPieceId,
      setSelectedDancerIds,
      setMarquee,
      activeFormation,
      setTrashUiVisible,
    ],
  );

  useEffect(() => {
    let queuedFormationUpdater:
      | ((
          f: NonNullable<typeof writeFormation>,
        ) => NonNullable<typeof writeFormation>)
      | null = null;
    let queuedFormationRafId: number | null = null;

    const flushQueuedFormationUpdate = () => {
      if (!queuedFormationUpdater) return;
      const updater = queuedFormationUpdater;
      queuedFormationUpdater = null;
      if (queuedFormationRafId != null) {
        cancelAnimationFrame(queuedFormationRafId);
        queuedFormationRafId = null;
      }
      updateActiveFormation(updater);
    };

    const queueFormationUpdate = (
      updater: (
        f: NonNullable<typeof writeFormation>,
      ) => NonNullable<typeof writeFormation>,
    ) => {
      queuedFormationUpdater = updater;
      if (queuedFormationRafId != null) return;
      queuedFormationRafId = requestAnimationFrame(() => {
        queuedFormationRafId = null;
        const nextUpdater = queuedFormationUpdater;
        queuedFormationUpdater = null;
        if (nextUpdater) updateActiveFormation(nextUpdater);
      });
    };

    const onMove = (e: PointerEvent) => {
      /** 1: 単一ダンサーのドラッグ（画面端のゴミ箱帯へドロップで削除） */
      const d = dragRef.current;
      if (d) {
        const next = pxToPct(
          e.clientX - d.offsetXPx,
          e.clientY - d.offsetYPx,
          e.shiftKey,
          false,
        );
        if (!next) return;
        const reveal = pointerInViewportTrashRevealZone(
          e.clientX,
          e.clientY,
          trashDropEdge,
        );
        if (reveal !== trashRevealActiveRef.current) {
          trashRevealActiveRef.current = reveal;
          setTrashUiVisible(reveal);
        }
        const overTrash = hitTrashDropZone(e.clientX, e.clientY);
        setTrashHotIfChanged(overTrash);
        if (overTrash) {
          if (alignGuides.x !== null || alignGuides.y !== null) {
            setAlignGuides({ x: null, y: null });
          }
          return;
        }
        /** 中央線・他ダンサーに近づいたらガイド線だけ出す（座標は引っ張らない） */
        const aligned = computeAlignmentSnap(
          next.xPct,
          next.yPct,
          new Set([d.dancerId]),
          !e.shiftKey,
        );
        if (
          aligned.guideX !== alignGuides.x ||
          aligned.guideY !== alignGuides.y
        ) {
          setAlignGuides({ x: aligned.guideX, y: aligned.guideY });
        }
        queueFormationUpdate((f) => ({
          ...f,
          dancers: f.dancers.map((x) =>
            x.id === d.dancerId
              ? { ...x, xPct: aligned.xPct, yPct: aligned.yPct }
              : x,
          ),
        }));
        return;
      }
      /** 1b0: 床テキストの角スケール */
      const fr = floorTextResizeDragRef.current;
      if (fr && e.pointerId === fr.pointerId) {
        const nd = Math.max(
          12,
          Math.hypot(e.clientX - fr.anchorX, e.clientY - fr.anchorY),
        );
        const ratio = clamp(nd / fr.startDist, 0.12, 14);
        const nextScale = clamp(fr.startScale * ratio, 0.2, 8);
        queueFormationUpdate((f) => ({
          ...f,
          floorMarkup: (f.floorMarkup ?? []).map((x) =>
            x.id === fr.id && x.kind === "text"
              ? { ...x, scale: nextScale }
              : x,
          ),
        }));
        return;
      }
      /** 1ba: ツールなし時 — テキスト上のタップ vs ドラッグ移動 */
      const tapOr = floorTextTapOrDragRef.current;
      if (
        tapOr &&
        e.pointerId === tapOr.pointerId &&
        !floorMarkupTextDragRef.current
      ) {
        const dist = Math.hypot(
          e.clientX - tapOr.startClientX,
          e.clientY - tapOr.startClientY,
        );
        if (dist > FLOOR_TEXT_TAP_DRAG_THRESHOLD_PX) {
          floorMarkupTextDragRef.current = {
            id: tapOr.id,
            startClientX: tapOr.startClientX,
            startClientY: tapOr.startClientY,
            startXPct: tapOr.startXPct,
            startYPct: tapOr.startYPct,
            layer: tapOr.layer,
          };
          floorTextTapOrDragRef.current = null;
          const rectEl =
            tapOr.layer === "screen" && viewportTextOverlayRoot
              ? viewportTextOverlayRoot
              : stageMainFloorRef.current;
          if (rectEl) {
            const rr = rectEl.getBoundingClientRect();
            const dxPct = ((e.clientX - tapOr.startClientX) / rr.width) * 100;
            const dyPct = ((e.clientY - tapOr.startClientY) / rr.height) * 100;
            const nx = round2(clamp(tapOr.startXPct + dxPct, -200, 200));
            const ny = round2(clamp(tapOr.startYPct + dyPct, -200, 200));
            const tid = tapOr.id;
            const isGlobal = (globalFloorMarkup ?? []).some((x) => x.id === tid);
            if (isGlobal && onUpdateGlobalFloorMarkup) {
              onUpdateGlobalFloorMarkup((prev) =>
                prev.map((x) =>
                  x.id === tid && x.kind === "text"
                    ? { ...x, xPct: nx, yPct: ny }
                    : x,
                )
              );
            } else {
              queueFormationUpdate((f) => ({
                ...f,
                floorMarkup: (f.floorMarkup ?? []).map((x) =>
                  x.id === tid && x.kind === "text"
                    ? { ...x, xPct: nx, yPct: ny }
                    : x,
                ),
              }));
            }
          }
        }
        return;
      }
      /** 1b: 床に置いたテキストの移動（画面端でゴミ箱表示・ドロップで削除） */
      const fmd = floorMarkupTextDragRef.current;
      if (fmd) {
        const rectEl =
          fmd.layer === "screen" && viewportTextOverlayRoot
            ? viewportTextOverlayRoot
            : stageMainFloorRef.current;
        if (!rectEl) return;
        const rr = rectEl.getBoundingClientRect();
        const dxPct = ((e.clientX - fmd.startClientX) / rr.width) * 100;
        const dyPct = ((e.clientY - fmd.startClientY) / rr.height) * 100;
        const nx = round2(clamp(fmd.startXPct + dxPct, -200, 200));
        const ny = round2(clamp(fmd.startYPct + dyPct, -200, 200));
        const reveal = pointerInViewportTrashRevealZone(
          e.clientX,
          e.clientY,
          trashDropEdge,
        );
        if (reveal !== trashRevealActiveRef.current) {
          trashRevealActiveRef.current = reveal;
          setTrashUiVisible(reveal);
        }
        const overTrash = hitTrashDropZone(e.clientX, e.clientY);
        setTrashHotIfChanged(overTrash);
        if (overTrash) {
          return;
        }
        const fmdIsGlobal = (globalFloorMarkup ?? []).some((x) => x.id === fmd.id);
        if (fmdIsGlobal && onUpdateGlobalFloorMarkup) {
          onUpdateGlobalFloorMarkup((prev) =>
            prev.map((x) =>
              x.id === fmd.id && x.kind === "text"
                ? { ...x, xPct: nx, yPct: ny }
                : x,
            )
          );
        } else {
          queueFormationUpdate((f) => ({
            ...f,
            floorMarkup: (f.floorMarkup ?? []).map((x) =>
              x.id === fmd.id && x.kind === "text"
                ? { ...x, xPct: nx, yPct: ny }
                : x,
            ),
          }));
        }
        return;
      }
      /** 1c-multi: 複数テキスト一括ドラッグ移動 */
      const multiDrag = floorTextMultiDragRef.current;
      if (multiDrag && e.pointerId === multiDrag.pointerId) {
        /* 初回 move 時に全選択テキストの開始位置を補完 */
        if (multiDrag.startPositions.size < multiDrag.ids.length) {
          const allMarkup = [
            ...(displayFloorMarkup ?? []),
            ...(globalFloorMarkup ?? []),
          ];
          for (const id of multiDrag.ids) {
            if (!multiDrag.startPositions.has(id)) {
              const found = allMarkup.find((x) => x.id === id && x.kind === "text");
              if (found) {
                const isGlobal = (globalFloorMarkup ?? []).some((x) => x.id === id);
                multiDrag.startPositions.set(id, {
                  xPct: (found as { xPct: number }).xPct,
                  yPct: (found as { yPct: number }).yPct,
                  layer: isGlobal ? "stage" : "stage",
                });
              }
            }
          }
        }
        const rectEl = stageMainFloorRef.current;
        if (!rectEl) return;
        const rr = rectEl.getBoundingClientRect();
        const dxPct = ((e.clientX - multiDrag.startClientX) / rr.width) * 100;
        const dyPct = ((e.clientY - multiDrag.startClientY) / rr.height) * 100;
        const reveal = pointerInViewportTrashRevealZone(
          e.clientX,
          e.clientY,
          trashDropEdge,
        );
        if (reveal !== trashRevealActiveRef.current) {
          trashRevealActiveRef.current = reveal;
          setTrashUiVisible(reveal);
        }
        const overTrash = hitTrashDropZone(e.clientX, e.clientY);
        setTrashHotIfChanged(overTrash);
        if (overTrash) return;
        const globalIds = new Set((globalFloorMarkup ?? []).map((x) => x.id));
        const globalUpdates = new Map<string, { xPct: number; yPct: number }>();
        const localUpdates = new Map<string, { xPct: number; yPct: number }>();
        for (const [id, start] of multiDrag.startPositions) {
          const nx = round2(clamp(start.xPct + dxPct, -200, 200));
          const ny = round2(clamp(start.yPct + dyPct, -200, 200));
          if (globalIds.has(id)) {
            globalUpdates.set(id, { xPct: nx, yPct: ny });
          } else {
            localUpdates.set(id, { xPct: nx, yPct: ny });
          }
        }
        if (globalUpdates.size > 0 && onUpdateGlobalFloorMarkup) {
          onUpdateGlobalFloorMarkup((prev) =>
            prev.map((x) => {
              const upd = globalUpdates.get(x.id);
              return upd && x.kind === "text" ? { ...x, ...upd } : x;
            }),
          );
        }
        if (localUpdates.size > 0) {
          queueFormationUpdate((f) => ({
            ...f,
            floorMarkup: (f.floorMarkup ?? []).map((x) => {
              const upd = localUpdates.get(x.id);
              return upd && x.kind === "text" ? { ...x, ...upd } : x;
            }),
          }));
        }
        return;
      }
      /** 1c: ヘッダから置くテキストのプレビュー位置ドラッグ */
      const ftpd = floorTextPlaceDragRef.current;
      if (ftpd && onFloorTextPlaceSessionChange) {
        const rectEl = viewportTextOverlayRoot ?? stageMainFloorRef.current;
        if (!rectEl) return;
        const rr = rectEl.getBoundingClientRect();
        const dxPct = ((e.clientX - ftpd.startClientX) / rr.width) * 100;
        const dyPct = ((e.clientY - ftpd.startClientY) / rr.height) * 100;
        const nx = round2(clamp(ftpd.startXPct + dxPct, -200, 200));
        const ny = round2(clamp(ftpd.startYPct + dyPct, -200, 200));
        onFloorTextPlaceSessionChange({ ...ftpd.session, xPct: nx, yPct: ny });
        return;
      }
      /** 2: 複数選択の一括移動（ゴミ箱一括削除付き） */
      const g = groupDragRef.current;
      if (g && g.mode === "move") {
        const stageDelta = screenDeltaPctToStageDelta(
          {
            xPct: ((e.clientX - g.startClientX) / g.floorWpx) * 100,
            yPct: ((e.clientY - g.startClientY) / g.floorHpx) * 100,
          },
          rot,
        );
        let dxPct = stageDelta.xPct;
        let dyPct = stageDelta.yPct;
        const idSet = new Set(g.ids);
        const STAGE_CENTER_PCT = 50;
        const CENTER_GUIDE_EPS = 0.02;
        /** 群移動中もポインタが画面端付近ならゴミ箱 UI を出す */
        const reveal = pointerInViewportTrashRevealZone(
          e.clientX,
          e.clientY,
          trashDropEdge,
        );
        if (reveal !== trashRevealActiveRef.current) {
          trashRevealActiveRef.current = reveal;
          setTrashUiVisible(reveal);
        }
        const overTrash = hitTrashDropZone(e.clientX, e.clientY);
        setTrashHotIfChanged(overTrash);
        if (overTrash) {
          /** ゴミ箱ホバー中はダンサーを固定して追従させない（単体ドラッグと揃える） */
          if (alignGuides.x !== null || alignGuides.y !== null) {
            setAlignGuides({ x: null, y: null });
          }
          return;
        }
        /**
         * 群移動でも先頭を代表にガイド線だけ出す（座標は引っ張らない）。
         */
        let guideX: number | null = null;
        let guideY: number | null = null;
        const leadId = g.ids[0];
        const leadStart = leadId ? g.startPositions.get(leadId) : undefined;
        if (leadStart && !e.shiftKey) {
          const leadX = leadStart.xPct + dxPct;
          const leadY = leadStart.yPct + dyPct;
          const aligned = computeAlignmentSnap(leadX, leadY, idSet, true);
          guideX = aligned.guideX;
          guideY = aligned.guideY;
        }
        /**
         * 先頭がスナップしなかった場合も、選択中の誰かがセンター線または
         * 他ダンサーの座標に揃っていればガイドを出す。
         */
        const outsideDancers = displayDancersSnapRef.current.filter(
          (d) => !idSet.has(d.id),
        );
        if (guideX == null) {
          outer: for (const id of g.ids) {
            const s = g.startPositions.get(id);
            if (!s) continue;
            const nx = round2(
              clamp(
                s.xPct + dxPct,
                DANCER_STAGE_POSITION_PCT_LO,
                DANCER_STAGE_POSITION_PCT_HI,
              ),
            );
            const xTargets = [
              STAGE_CENTER_PCT,
              ...outsideDancers.map((d) => d.xPct),
            ];
            for (const tx of xTargets) {
              if (Math.abs(nx - tx) <= CENTER_GUIDE_EPS) {
                guideX = tx;
                break outer;
              }
            }
          }
        }
        if (guideY == null) {
          outer: for (const id of g.ids) {
            const s = g.startPositions.get(id);
            if (!s) continue;
            const ny = round2(
              clamp(
                s.yPct + dyPct,
                DANCER_STAGE_POSITION_PCT_LO,
                DANCER_STAGE_POSITION_PCT_HI,
              ),
            );
            const yTargets = [
              STAGE_CENTER_PCT,
              ...outsideDancers.map((d) => d.yPct),
            ];
            for (const ty of yTargets) {
              if (Math.abs(ny - ty) <= CENTER_GUIDE_EPS) {
                guideY = ty;
                break outer;
              }
            }
          }
        }
        if (guideX !== alignGuides.x || guideY !== alignGuides.y) {
          setAlignGuides({ x: guideX, y: guideY });
        }
        queueFormationUpdate((f) => ({
          ...f,
          dancers: f.dancers.map((x) => {
            if (!idSet.has(x.id)) return x;
            const s = g.startPositions.get(x.id);
            if (!s) return x;
            const nx = clamp(
              s.xPct + dxPct,
              DANCER_STAGE_POSITION_PCT_LO,
              DANCER_STAGE_POSITION_PCT_HI,
            );
            const ny = clamp(
              s.yPct + dyPct,
              DANCER_STAGE_POSITION_PCT_LO,
              DANCER_STAGE_POSITION_PCT_HI,
            );
            return { ...x, xPct: round2(nx), yPct: round2(ny) };
          }),
        }));
        return;
      }
      /** 3: 複数選択の群スケール（枠のハンドル） */
      if (g && g.mode === "scale") {
        const el = stageMainFloorRef.current;
        if (!el) return;
        const rr = el.getBoundingClientRect();
        const floorW = rr.width || 1;
        const floorH = rr.height || 1;
        const curXPct = ((e.clientX - rr.left) / floorW) * 100;
        const curYPct = ((e.clientY - rr.top) / floorH) * 100;
        const grabXPct = ((g.startClientX - rr.left) / floorW) * 100;
        const grabYPct = ((g.startClientY - rr.top) / floorH) * 100;
        /**
         * コーナーハンドルは既定で比率（アスペクト保持）スケール。
         * 辺ハンドルは 1 軸のみ。Shift を押すと挙動を反転（コーナーでも 1 軸・辺でも比率保持）。
         */
        const isCorner =
          g.handle === "ne" ||
          g.handle === "nw" ||
          g.handle === "se" ||
          g.handle === "sw";
        const keepAspect = e.shiftKey ? !isCorner : isCorner;
        const { sx, sy, ax, ay } = groupScaleForHandle(
          g.handle,
          g.startBox,
          curXPct,
          curYPct,
          keepAspect,
          { x: grabXPct, y: grabYPct },
        );
        const idSet = new Set(g.ids);
        const rawNextX = new Map<string, number>();
        const rawNextY = new Map<string, number>();
        const startX = new Map<string, number>();
        for (const id of g.ids) {
          const s = g.startPositions.get(id);
          if (!s) continue;
          startX.set(id, s.xPct);
          rawNextX.set(
            id,
            clamp(
              ax + (s.xPct - ax) * sx,
              DANCER_STAGE_POSITION_PCT_LO,
              DANCER_STAGE_POSITION_PCT_HI,
            ),
          );
          rawNextY.set(
            id,
            clamp(
              ay + (s.yPct - ay) * sy,
              DANCER_STAGE_POSITION_PCT_LO,
              DANCER_STAGE_POSITION_PCT_HI,
            ),
          );
        }
        const widthMm =
          stageResizeDraft?.stageWidthMm ?? stageWidthMm ?? null;
        const equalizedX =
          typeof widthMm === "number" && widthMm > 0
            ? equalizeXPctByStartCenterDistanceSlot(
                rawNextX,
                startX,
                widthMm,
                50,
              )
            : rawNextX;
        queueFormationUpdate((f) => ({
          ...f,
          dancers: f.dancers.map((x) => {
            if (!idSet.has(x.id)) return x;
            if (!equalizedX.has(x.id) || !rawNextY.has(x.id)) return x;
            const nx = equalizedX.get(x.id)!;
            const ny = rawNextY.get(x.id)!;
            return {
              ...x,
              // X は 5cm 格子の mm 復元値をそのまま（round2 で格子崩れしない）
              xPct:
                typeof widthMm === "number" && widthMm > 0
                  ? nx
                  : round2(nx),
              yPct: round2(ny),
            };
          }),
        }));
        setTrashHotIfChanged(false);
        return;
      }
      /** 4: 向き（丸い回転ハンドル）— 1 人は向きのみ。複数は枠中心まわりに位置＋向きを剛体回転 */
      const markerRot = markerRotateRef.current;
      if (markerRot) {
        const curAngle = Math.atan2(
          e.clientY - markerRot.centerClientY,
          e.clientX - markerRot.centerClientX,
        );
        let deltaRad = curAngle - markerRot.startPointerAngle;
        while (deltaRad > Math.PI) deltaRad -= 2 * Math.PI;
        while (deltaRad < -Math.PI) deltaRad += 2 * Math.PI;
        const deltaDeg = (deltaRad * 180) / Math.PI;
        const cos = Math.cos(deltaRad);
        const sin = Math.sin(deltaRad);
        const draft = new Map<string, number>();
        for (const id of markerRot.ids) {
          const s = markerRot.startFacings.get(id) ?? 0;
          draft.set(id, normalizeDancerFacingDeg(s + deltaDeg));
        }
        markerFacingDraftRef.current = draft;
        setMarkerFacingDraft(draft);
        if (markerRot.mode === "groupRigid") {
          setGroupRotateGuideDeltaDeg(deltaDeg);
        }
        if (
          markerRot.mode === "groupRigid" &&
          markerRot.startPositions &&
          markerRot.startPositions.size > 0
        ) {
          const floor = stageMainFloorRef.current;
          if (floor) {
            const r = floor.getBoundingClientRect();
            const w = r.width;
            const h = r.height;
            if (w > 0 && h > 0) {
              const draftPos = new Map<
                string,
                { xPct: number; yPct: number }
              >();
              for (const id of markerRot.ids) {
                const s = markerRot.startPositions.get(id);
                if (!s) continue;
                const px0 = r.left + (s.xPct / 100) * w;
                const py0 = r.top + (s.yPct / 100) * h;
                const vx = px0 - markerRot.centerClientX;
                const vy = py0 - markerRot.centerClientY;
                const px1 = markerRot.centerClientX + vx * cos - vy * sin;
                const py1 = markerRot.centerClientY + vx * sin + vy * cos;
                const nxPct = clamp(
                  ((px1 - r.left) / w) * 100,
                  DANCER_STAGE_POSITION_PCT_LO,
                  DANCER_STAGE_POSITION_PCT_HI,
                );
                const nyPct = clamp(
                  ((py1 - r.top) / h) * 100,
                  DANCER_STAGE_POSITION_PCT_LO,
                  DANCER_STAGE_POSITION_PCT_HI,
                );
                draftPos.set(id, {
                  xPct: round2(nxPct),
                  yPct: round2(nyPct),
                });
              }
              markerGroupPosDraftRef.current = draftPos;
              setMarkerGroupPosDraft(draftPos);
            }
          }
        }
        setTrashHotIfChanged(false);
        return;
      }
      /** 5: 代表ダンサー右下の○サイズハンドル（○直径のみ。名前サイズは青ハンドル） */
      const m = markerResizeRef.current;
      if (m) {
        const dx = e.clientX - m.startClientX;
        const dy = e.clientY - m.startClientY;
        /** 右下方向に引っ張ると大きく、左上に引くと小さくなる */
        const bulk = m.ids.length >= 2;
        const delta =
          ((dx + dy) * (bulk ? 0.85 : 0.65)) / narrowFloorScale;
        const draft = computeMarkerResizeDraftSizes({
          startSizes: m.startSizes,
          delta,
          minPx: MARKER_PX_MIN,
          maxPx: MARKER_PX_MAX,
          bulk,
          anchorSizePx: m.anchorSizePx,
        });
        flushSync(() => {
          setMarkerDiamDraft(new Map(draft));
        });
        setTrashHotIfChanged(false);
        return;
      }
      /** 5b: 名前サイズハンドル（上下ドラッグ・○とは独立） */
      const nf = nameBelowFontResizeRef.current;
      if (nf) {
        const dy = e.clientY - nf.startClientY;
        const bulk = nf.ids.length >= 2;
        const draft = computeNameBelowFontResizeDraftSizes({
          startFonts: nf.startFonts,
          deltaY: dy,
          bulk,
          anchorFontPx: nf.anchorFontPx,
        });
        flushSync(() => {
          setNameBelowFontDraft(new Map(draft));
        });
        setTrashHotIfChanged(false);
        return;
      }
      /** 6: マーキー（範囲選択） */
      const mq = marqueeSessionRef.current;
      if (mq) {
        const el = stageMainFloorRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const curXPct = clamp(
          ((e.clientX - r.left) / r.width) * 100,
          DANCER_STAGE_POSITION_PCT_LO,
          DANCER_STAGE_POSITION_PCT_HI,
        );
        const curYPct = clamp(
          ((e.clientY - r.top) / r.height) * 100,
          DANCER_STAGE_POSITION_PCT_LO,
          DANCER_STAGE_POSITION_PCT_HI,
        );
        mq.movedPx = Math.max(
          mq.movedPx,
          Math.hypot(e.clientX - mq.startClientX, e.clientY - mq.startClientY),
        );
        setMarquee({
          startXPct: mq.startXPct,
          startYPct: mq.startYPct,
          curXPct,
          curYPct,
        });
        setTrashHotIfChanged(false);
        return;
      }
      setTrashHotIfChanged(false);
    };
    const onUp = (e: PointerEvent) => {
      flushQueuedFormationUpdate();
      const tapUp = floorTextTapOrDragRef.current;
      if (tapUp && e.pointerId === tapUp.pointerId) {
        floorTextTapOrDragRef.current = null;
        const dist = Math.hypot(
          e.clientX - tapUp.startClientX,
          e.clientY - tapUp.startClientY,
        );
        if (dist <= FLOOR_TEXT_TAP_DRAG_THRESHOLD_PX && setPiecesEditable) {
          setSelectedFloorTextIds([]);
          setSelectedFloorTextId(tapUp.id);
          setFloorTextEditId(tapUp.id);
          const tapIsGlobal = (globalFloorMarkup ?? []).some(
            (x) => x.id === tapUp.id,
          );
          setFloorTextDraft((d) => ({
            ...d,
            body: tapUp.text,
            fontSizePx: tapUp.fontSizePx,
            fontWeight: tapUp.fontWeight,
            color: tapUp.color,
            fontFamily: tapUp.fontFamily,
            scope: tapIsGlobal ? "global" : "formation",
          }));
        }
      }
      const floorTextDragEnd = floorMarkupTextDragRef.current;
      if (floorTextDragEnd && hitTrashDropZone(e.clientX, e.clientY)) {
        onGestureHistoryEnd?.();
        markHistorySkipNextPush?.();
        removeFloorMarkupById(floorTextDragEnd.id);
      }
      /* 複数テキスト一括ドラッグのポインターアップ */
      const multiDragEnd = floorTextMultiDragRef.current;
      if (multiDragEnd && e.pointerId === multiDragEnd.pointerId) {
        if (hitTrashDropZone(e.clientX, e.clientY)) {
          onGestureHistoryEnd?.();
          markHistorySkipNextPush?.();
          const globalIds = new Set((globalFloorMarkup ?? []).map((x) => x.id));
          for (const id of multiDragEnd.ids) {
            if (globalIds.has(id)) {
              removeGlobalFloorMarkupById?.(id);
            } else {
              removeFloorMarkupById(id);
            }
          }
          setSelectedFloorTextIds([]);
        } else {
          onGestureHistoryEnd?.();
        }
        floorTextMultiDragRef.current = null;
        setTrashUiVisible(false);
        trashRevealActiveRef.current = false;
      }
      const d = dragRef.current;
      const gUp = groupDragRef.current;
      if (d && hitTrashDropZone(e.clientX, e.clientY)) {
        onGestureHistoryEnd?.();
        if (!shouldConfirmMemberDeleteScope(project)) {
          markHistorySkipNextPush?.();
        }
        removeDancerById(d.dancerId);
      } else if (
        gUp &&
        gUp.mode === "move" &&
        hitTrashDropZone(e.clientX, e.clientY)
      ) {
        onGestureHistoryEnd?.();
        if (!shouldConfirmMemberDeleteScope(project)) {
          markHistorySkipNextPush?.();
        }
        removeDancersByIds(gUp.ids);
      } else if (
        d != null ||
        (gUp != null && (gUp.mode === "move" || gUp.mode === "scale"))
      ) {
        onGestureHistoryEnd?.();
      }
      dragRef.current = null;
      floorMarkupTextDragRef.current = null;
      floorTextResizeDragRef.current = null;
      floorTextPlaceDragRef.current = null;
      floorTextMultiDragRef.current = null;
      groupDragRef.current = null;
      /** 向き／複数時は位置も含む回転ドラッグの確定 */
      const rotUp = markerRotateRef.current;
      const facingDraftSnap = markerFacingDraftRef.current;
      const posDraftSnap = markerGroupPosDraftRef.current;
      if (rotUp && facingDraftSnap && facingDraftSnap.size > 0) {
        let facingChanged = false;
        for (const id of rotUp.ids) {
          const a = normalizeDancerFacingDeg(rotUp.startFacings.get(id) ?? 0);
          const b = normalizeDancerFacingDeg(facingDraftSnap.get(id) ?? a);
          if (a !== b) {
            facingChanged = true;
            break;
          }
        }
        let posChanged = false;
        if (
          rotUp.mode === "groupRigid" &&
          rotUp.startPositions &&
          posDraftSnap &&
          posDraftSnap.size > 0
        ) {
          for (const id of rotUp.ids) {
            const a = rotUp.startPositions.get(id);
            const b = posDraftSnap.get(id);
            if (a && b && (a.xPct !== b.xPct || a.yPct !== b.yPct)) {
              posChanged = true;
              break;
            }
          }
        }
        if (facingChanged || posChanged) {
          const lookScope = useDancerMarkerLookScopeStore.getState().scope;
          setProject((p0) => {
            let p: ChoreographyProjectJson = p0;
            if (facingChanged && lookScope === "all" && formationIdForWrites) {
              for (const [id, deg] of facingDraftSnap) {
                if (!rotUp.ids.includes(id)) continue;
                p = applyDancerMarkerLook(p, {
                  formationId: formationIdForWrites,
                  cueId: editCueId,
                  dancerIds: [id],
                  scope: "all",
                  patch: { kind: "facing", deg },
                });
              }
            }
            return {
            ...p,
            formations: p.formations.map((f) =>
              f.id === formationIdForWrites
                ? {
                    ...f,
                    dancers: f.dancers.map((x) => {
                      if (!rotUp.ids.includes(x.id)) return x;
                      let next: DancerSpot = { ...x };
                      if (posDraftSnap?.has(x.id)) {
                        const pr = posDraftSnap.get(x.id)!;
                        next = { ...next, xPct: pr.xPct, yPct: pr.yPct };
                      }
                      if (facingDraftSnap.has(x.id)) {
                        const deg = normalizeDancerFacingDeg(
                          facingDraftSnap.get(x.id)!,
                        );
                        const { facingDeg: _fd, ...rest } = next;
                        next = deg === 0 ? rest : { ...rest, facingDeg: deg };
                      }
                      return next;
                    }),
                  }
                : f,
            ),
            };
          });
        }
      }
      markerRotateRef.current = null;
      markerFacingDraftRef.current = null;
      markerGroupPosDraftRef.current = null;
      setMarkerFacingDraft(null);
      setMarkerGroupPosDraft(null);
      /** ○サイズ確定 → 適用範囲（このキュー / すべて）を確認（プレビューは確定まで残す） */
      const m = markerResizeRef.current;
      if (m && markerDiamDraft && markerDiamDraft.size > 0) {
        const changed = [...markerDiamDraft.entries()].some(
          ([id, v]) => m.startSizes.get(id) !== v,
        );
        if (changed) {
          setSizeApplyPending({
            kind: "marker",
            overrides: new Map(markerDiamDraft),
          });
        } else {
          setMarkerDiamDraft(null);
        }
      } else {
        setMarkerDiamDraft(null);
      }
      markerResizeRef.current = null;
      /** 名下フォントサイズ確定 → 適用範囲を確認 */
      const nf = nameBelowFontResizeRef.current;
      if (nf && nameBelowFontDraft && nameBelowFontDraft.size > 0) {
        const changed = [...nameBelowFontDraft.entries()].some(
          ([id, v]) => nf.startFonts.get(id) !== v,
        );
        if (changed) {
          setSizeApplyPending({
            kind: "name",
            overrides: new Map(nameBelowFontDraft),
          });
        } else {
          setNameBelowFontDraft(null);
        }
      } else {
        setNameBelowFontDraft(null);
      }
      nameBelowFontResizeRef.current = null;
      /** マーキー完了 → 範囲内のダンサーを選択 */
      const mq = marqueeSessionRef.current;
      if (mq) {
        const el = stageMainFloorRef.current;
        if (el) {
          const r = el.getBoundingClientRect();
          const endXPct = clamp(
            ((e.clientX - r.left) / r.width) * 100,
            DANCER_STAGE_POSITION_PCT_LO,
            DANCER_STAGE_POSITION_PCT_HI,
          );
          const endYPct = clamp(
            ((e.clientY - r.top) / r.height) * 100,
            DANCER_STAGE_POSITION_PCT_LO,
            DANCER_STAGE_POSITION_PCT_HI,
          );
          const minX = Math.min(mq.startXPct, endXPct);
          const maxX = Math.max(mq.startXPct, endXPct);
          const minY = Math.min(mq.startYPct, endYPct);
          const maxY = Math.max(mq.startYPct, endYPct);
          const dragged = mq.movedPx > 3;
          if (dragged) {
            const dancersNow =
              writeFormation?.dancers ?? activeFormation?.dancers ?? [];
            const hit = dancersNow
              .filter(
                (x) =>
                  x.xPct >= minX &&
                  x.xPct <= maxX &&
                  x.yPct >= minY &&
                  x.yPct <= maxY,
              )
              .map((x) => x.id);
            const combined = mq.additive
              ? Array.from(new Set([...mq.baseIds, ...hit]))
              : hit;
            setSelectedDancerIds(combined);
          }
        }
        marqueeSessionRef.current = null;
        setMarquee(null);
      }
      setTrashHotIfChanged(false);
      trashRevealActiveRef.current = false;
      setTrashUiVisible(false);
      setAlignGuides({ x: null, y: null });
      setDragGhostById(null);
      setBulkHideDancerGlyphs(false);
      setGroupRotateGuideDeltaDeg(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      if (queuedFormationRafId != null) {
        cancelAnimationFrame(queuedFormationRafId);
        queuedFormationRafId = null;
      }
      queuedFormationUpdater = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [
    pxToPct,
    updateActiveFormation,
    hitTrashDropZone,
    removeDancerById,
    removeDancersByIds,
    removeFloorMarkupById,
    setTrashHotIfChanged,
    trashDropEdge,
    markerDiamDraft,
    narrowFloorScale,
    nameBelowFontDraft,
    setProject,
    writeFormation,
    activeFormation,
    computeAlignmentSnap,
    alignGuides.x,
    alignGuides.y,
    formationIdForWrites,
    editCueId,
    onFloorTextPlaceSessionChange,
    setFloorMarkupTool,
    setPiecesEditable,
    onGestureHistoryEnd,
    markHistorySkipNextPush,
    viewportTextOverlayRoot,
    globalFloorMarkup,
    onUpdateGlobalFloorMarkup,
    removeGlobalFloorMarkupById,
    displayFloorMarkup,
    setSelectedFloorTextIds,
    rot,
    stageWidthMm,
    stageResizeDraft?.stageWidthMm,
  ]);

  /** 選択中ダンサーの微移動（Alt+矢印キーとスマホ矢印ボタン共通）。方向は画面方向。 */
  const nudgeSelectedDancers = useCallback(
    (dk: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown", fine: boolean) => {
      if (selectedDancerIds.length === 0) return;
      const stepPct = fine ? 0.05 : 0.25;
      const idSet = new Set(selectedDancerIds);
      const flip = isStageHalfTurn(rot) ? -1 : 1;
      updateActiveFormation((f) => ({
        ...f,
        dancers: f.dancers.map((x) => {
          if (!idSet.has(x.id)) return x;
          let xPct = x.xPct;
          let yPct = x.yPct;
          if (dk === "ArrowLeft" || dk === "ArrowRight") {
            const dir = ((dk === "ArrowLeft" ? -1 : 1) * flip) as -1 | 1;
            xPct = fine
              ? nudgeXPctForAltArrow(xPct, dir, { stepPct })
              : nudgeXPctForAltArrow(xPct, dir, { stageWidthMm, stepPct });
          } else {
            const dir = ((dk === "ArrowUp" ? -1 : 1) * flip) as -1 | 1;
            yPct = fine
              ? nudgeYPctForAltArrow(yPct, dir, { stepPct })
              : nudgeYPctForAltArrow(yPct, dir, { stageDepthMm, stepPct });
          }
          return {
            ...x,
            xPct:
              !fine &&
              (dk === "ArrowLeft" || dk === "ArrowRight") &&
              typeof stageWidthMm === "number" &&
              stageWidthMm > 0
                ? xPct
                : round2(xPct),
            yPct:
              !fine &&
              (dk === "ArrowUp" || dk === "ArrowDown") &&
              typeof stageDepthMm === "number" &&
              stageDepthMm > 0
                ? yPct
                : round2(yPct),
          };
        }),
      }));
    },
    [selectedDancerIds, updateActiveFormation, stageWidthMm, stageDepthMm, rot]
  );

  const cancelShapePreview = useCallback(() => {
    setShapePreviewById(null);
    setShapePreviewMeta(null);
    setDepthPreviewById(null);
    setDepthPreviewPair(null);
    setRotationPreviewById(null);
    setRotationPreviewDir(null);
    setTidyPreviewById(null);
    setTidyPreviewActionId(null);
    shapePreviewKeyRef.current = "";
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (viewMode === "view") return;
      if (playbackDancers || previewDancers) return;
      if (dancerQuickEditId) return;
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)
        return;
      if (t instanceof HTMLElement && t.isContentEditable) return;

      if ((e.metaKey || e.ctrlKey) && (e.key === "d" || e.key === "D")) {
        e.preventDefault();
        duplicateDancerIds(selectedDancerIds);
        return;
      }

      if (e.key === "Escape") {
        if (
          (shapePreviewById && shapePreviewById.size > 0) ||
          (depthPreviewById && depthPreviewById.size > 0) ||
          (rotationPreviewById && rotationPreviewById.size > 0) ||
          (tidyPreviewById && tidyPreviewById.size > 0)
        ) {
          e.preventDefault();
          cancelShapePreview();
          return;
        }
        groupDragRef.current = null;
        markerRotateRef.current = null;
        markerFacingDraftRef.current = null;
        markerGroupPosDraftRef.current = null;
        floorMarkupTextDragRef.current = null;
        floorTextTapOrDragRef.current = null;
        clearSelectedDancers();
        setMarquee(null);
        marqueeSessionRef.current = null;
        setFloorMarkupTool(null);
        floorLineSessionRef.current = null;
        setFloorLineDraft(null);
        setFloorTextDraft({ ...EMPTY_FLOOR_TEXT_DRAFT });
        setFloorTextEditId(null);
        setFloorTextInlineRect(null);
        setDragGhostById(null);
        setMarkerFacingDraft(null);
        setMarkerGroupPosDraft(null);
        setBulkHideDancerGlyphs(false);
        setGroupRotateGuideDeltaDeg(null);
        return;
      }
      /** 選択中が 1 件以上なら Alt+矢印で微移動。複数選択時は群全体を動かす。 */
      if (!e.altKey || selectedDancerIds.length === 0) return;
      const dk = resolveStageArrowNudgeKey(e);
      if (!dk) return;
      e.preventDefault();
      nudgeSelectedDancers(dk, e.shiftKey);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    viewMode,
    playbackDancers,
    previewDancers,
    dancerQuickEditId,
    selectedDancerIds,
    updateActiveFormation,
    duplicateDancerIds,
    stageWidthMm,
    stageDepthMm,
    clearSelectedDancers,
    shapePreviewById,
    depthPreviewById,
    rotationPreviewById,
    tidyPreviewById,
    cancelShapePreview,
    nudgeSelectedDancers,
  ]);

  /**
   * `rot` は `useStageBoardLayoutAfterDraft`（`stageShell` 相当の束）由来。
   * 客席を画面上にしたとき `rot` が 180° になり、帯ラベル・場ミリ数字が上下逆さまに見える。
   * 人数バッジと同様に、文字だけ画面に対して正立させる（transformOrigin で辺に固定）。
   */
  const labelScreenKeepUpright = useCallback(
    (origin: string): CSSProperties =>
      rot % 360 !== 0
        ? { transform: `rotate(${-rot}deg)`, transformOrigin: origin }
        : {},
    [rot],
  );

  /** 床下の一括ツールバー用。常に高さを確保してコンテナクエリの高さが選択で変わらないようにする */
  const canStageBulkTools =
    viewMode !== "view" &&
    stageInteractionsEnabled &&
    !playbackOrPreview &&
    !previewDancers;
  /** 右クリック後の色一括バーがあるときだけ下余白を確保（名前・向きの帯はステージまわりの設定に集約） */
  const reserveStageBulkToolbarHeight = showStageDancerColorToolbar;

  const tapStageToEditLayout =
    viewMode === "edit" &&
    !!playbackDancers &&
    !previewDancers &&
    typeof onRequestLayoutEditFromStage === "function";

  const handleTapOverlayPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!tapStageToEditLayout || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      onRequestLayoutEditFromStage();
    },
    [tapStageToEditLayout, onRequestLayoutEditFromStage],
  );

  /**
   * センターに近い順に k=1,2,3…（左右の線は同じ番号）。xp は SVG / 観客席帯ラベル共通。
   * 上手・下手が左右対称になるよう、丸めや定数オフセットは入れずに厳密な％値を使う。
   */
  const guideLineDrawMarks = useMemo(() => {
    const interval = centerFieldGuideIntervalMm;
    if (interval == null || interval <= 0 || Wmm <= 0) return [];
    const half = Wmm / 2;
    const marks: { xp: number; k: number }[] = [];
    let k = 1;
    const maxPairs = 200;
    while (k * interval <= half + 1e-9 && k <= maxPairs) {
      const deltaPct = ((k * interval) / Wmm) * 100;
      const left = Math.min(100, Math.max(0, 50 - deltaPct));
      const right = Math.min(100, Math.max(0, 50 + deltaPct));
      marks.push({ xp: left, k });
      marks.push({ xp: right, k });
      k++;
    }
    return marks;
  }, [centerFieldGuideIntervalMm, Wmm]);

  const currentTimeSec = usePlaybackUiStore((s) => s.currentTimeSec);
  const stageLightsVisibleOnStage = useStageLightsViewStore(
    (s) => s.visibleOnStage
  );
  const setStageLightsVisibleOnStage = useStageLightsViewStore(
    (s) => s.setVisibleOnStage
  );
  const toggleStageLightsVisibleOnStage = useStageLightsViewStore(
    (s) => s.toggleVisibleOnStage
  );
  const sleeveCurtains = useMemo(
    () =>
      normalizeStageSleeveCurtains(
        project.stageSleeveCurtains,
        project.stageSleeveCurtainDepthsMm
      ),
    [project.stageSleeveCurtains, project.stageSleeveCurtainDepthsMm]
  );
  const sleeveMarks = useMemo(
    () =>
      buildSleeveCurtainMarksFromCurtains(
        sleeveCurtains,
        stageDepthMm,
        stageWidthMm,
        sideStageMm
      ),
    [sleeveCurtains, stageDepthMm, stageWidthMm, sideStageMm]
  );
  const activeStageLights = useMemo(
    () =>
      stageLightsVisibleOnStage
        ? activeStageLightsAtTime(project.stageLights, currentTimeSec, {
            cues: project.cues,
            // 再生中は時間帯どおり。停止中は選択キューの照明を優先表示。
            focusCueId: lightsLockedByPlayback ? null : editCueId,
          })
        : [],
    [
      stageLightsVisibleOnStage,
      project.stageLights,
      project.cues,
      currentTimeSec,
      editCueId,
      lightsLockedByPlayback,
    ]
  );
  const stageHesoVisible = project.stageHesoVisible === true;
  const stageCenterMarks = project.stageCenterMarks ?? [];
  const sleeveEditable =
    viewMode !== "view" &&
    !playbackOrPreview &&
    Boolean(onSleeveCurtainsChange) &&
    typeof stageDepthMm === "number" &&
    stageDepthMm > 0;
  const centerMarksEditable =
    stageArchitectureEditActive &&
    viewMode !== "view" &&
    !playbackOrPreview &&
    Boolean(onCenterMarksChange) &&
    stageHesoVisible &&
    stageCenterMarks.length > 0;
  const stageLightsEditable =
    viewMode !== "view" &&
    !lightsLockedByPlayback &&
    Boolean(onStageLightsChange) &&
    stageLightsVisibleOnStage;

  useEffect(() => {
    if (stageLightsVisibleOnStage) return;
    onSelectStageLightId?.(null);
  }, [stageLightsVisibleOnStage, onSelectStageLightId]);

  const mainFloorStyle: CSSProperties = useMemo(
    () => ({
      position: "relative",
      width: "100%",
      height: "100%",
      minWidth: 0,
      minHeight: 0,
      isolation: "isolate",
      /** 常に印を床パネル外（翼・花道側）にも描けるよう visible（再生中も客席帯を切らない） */
      overflow: "visible",
      background: `linear-gradient(180deg, #0f1729 0%, #0a0f18 42%, ${shell.bgDeep} 100%)`,
    }),
    [shell.bgDeep],
  );

  const mmLabel = useCallback(
    (xPct: number, yPct: number) => {
      if (stageWidthMm == null || stageDepthMm == null) return null;
      const xMm = Math.round((xPct / 100) * stageWidthMm);
      const yMm = Math.round((yPct / 100) * stageDepthMm);
      return `${xMm} × ${yMm} mm`;
    },
    [stageWidthMm, stageDepthMm],
  );

  /** 画面端の削除帯は出さない（印のゴミ箱・右クリック削除を使う） */
  const showTrashDrop = false;

  /** 選択中の代表ダンサー（先頭）の座標。○サイズハンドルをその右下に置く。 */
  const primarySelectedDancer = useMemo(() => {
    if (playbackOrPreview) return null;
    if (viewMode === "view") return null;
    if (!stageInteractionsEnabled) return null;
    if (selectedDancerIds.length < 1) return null;
    const ds = writeFormation?.dancers ?? activeFormation?.dancers ?? [];
    const id = selectedDancerIds[0]!;
    const base = ds.find((x) => x.id === id) ?? null;
    if (!base) return null;
    const pos = getEffectiveDancerPosition(base, positionOverlays);
    if (pos.xPct === base.xPct && pos.yPct === base.yPct) return base;
    return { ...base, xPct: pos.xPct, yPct: pos.yPct };
  }, [
    selectedDancerIds,
    writeFormation,
    activeFormation,
    playbackOrPreview,
    viewMode,
    stageInteractionsEnabled,
    positionOverlays,
  ]);

  const quickEditDancer = useMemo(() => {
    if (!dancerQuickEditId || !writeFormation) return null;
    return (
      writeFormation.dancers.find((x) => x.id === dancerQuickEditId) ?? null
    );
  }, [dancerQuickEditId, writeFormation]);

  /** 名簿に紐づくときはメンバー側の身長・学年などをマージしてダイアログに出す */
  const quickEditDancerForDialog = useMemo((): DancerSpot | null => {
    if (!quickEditDancer) return null;
    const cmid = quickEditDancer.crewMemberId;
    if (!cmid) return quickEditDancer;
    for (const c of project.crews) {
      const m = c.members.find((x) => x.id === cmid);
      if (m) {
        const pick = (
          spot: string | undefined,
          crew: string | undefined,
        ): string | undefined =>
          spot != null && spot.trim() !== "" ? spot : crew;
        return {
          ...quickEditDancer,
          label:
            quickEditDancer.label?.trim() !== ""
              ? quickEditDancer.label
              : m.label,
          heightCm: quickEditDancer.heightCm ?? m.heightCm,
          gradeLabel: pick(quickEditDancer.gradeLabel, m.gradeLabel),
          genderLabel: pick(quickEditDancer.genderLabel, m.genderLabel),
          skillRankLabel: pick(
            quickEditDancer.skillRankLabel,
            m.skillRankLabel,
          ),
          note: pick(quickEditDancer.note, m.note),
        };
      }
    }
    return quickEditDancer;
  }, [quickEditDancer, project.crews]);

  const commitSizeApplyPending = useCallback(
    (scope: DancerSizeApplyScope) => {
      if (!sizeApplyPending || !formationIdForWrites) {
        setSizeApplyPending(null);
        setMarkerDiamDraft(null);
        setNameBelowFontDraft(null);
        return;
      }
      const { kind, overrides } = sizeApplyPending;
      const field = kind === "marker" ? "sizePx" : "nameBelowFontPx";
      setProject((p) => ({
        ...p,
        formations: applyDancerFieldOverridesToFormations(p.formations, {
          scope,
          currentFormationId: formationIdForWrites,
          overrides,
          field,
        }),
      }));
      setSizeApplyPending(null);
      setMarkerDiamDraft(null);
      setNameBelowFontDraft(null);
    },
    [sizeApplyPending, formationIdForWrites, setProject],
  );

  const cancelSizeApplyPending = useCallback(() => {
    setSizeApplyPending(null);
    setMarkerDiamDraft(null);
    setNameBelowFontDraft(null);
  }, []);

  const applyDancerQuickEdit = useCallback(
    (patch: DancerQuickEditApply) => {
      if (!formationIdForWrites || !dancerQuickEditId) return;
      setProject((p) => {
        const form = p.formations.find((f) => f.id === formationIdForWrites);
        const spot = form?.dancers.find((x) => x.id === dancerQuickEditId);
        if (!form || !spot) return p;
        const dancerId = spot.id;
        const cmid = spot.crewMemberId;
        const matches = (x: DancerSpot) =>
          x.id === dancerId || Boolean(cmid && x.crewMemberId === cmid);
        const genderChanged =
          (patch.genderLabel ?? "") !== (spot.genderLabel ?? "");
        const colorPicked =
          modDancerColorIndex(patch.colorIndex) !==
          modDancerColorIndex(spot.colorIndex);
        const colorOverridesGender = genderChanged
          ? undefined
          : colorPicked
            ? true
            : spot.colorOverridesGender;

        let crews = p.crews;
        if (cmid) {
          crews = p.crews.map((crew) => ({
            ...crew,
            members: crew.members.map((m) =>
              m.id === cmid
                ? {
                    ...m,
                    label: patch.label.slice(0, 120),
                    colorIndex: modDancerColorIndex(patch.colorIndex),
                    heightCm: patch.heightCm,
                    gradeLabel: patch.gradeLabel,
                    genderLabel: patch.genderLabel,
                    colorOverridesGender,
                    skillRankLabel: patch.skillRankLabel,
                    note: patch.note,
                  }
                : m,
            ),
          }));
        }

        return {
          ...p,
          crews,
          formations: p.formations.map((f) => ({
            ...f,
            dancers: f.dancers.map((x) => {
              if (!matches(x)) return x;
              const slicedBadge = sliceMarkerBadgeForStorage(patch.markerBadge);
              const nextFace = patch.faceStamp;
              const { faceStamp: _dropFace, figure3d: _dropFig, ...restSpot } = x;
              const withMeta = {
                ...restSpot,
                label: patch.label.slice(0, 120),
                colorIndex: modDancerColorIndex(patch.colorIndex),
                note: patch.note,
                heightCm: patch.heightCm,
                gradeLabel: patch.gradeLabel,
                genderLabel: patch.genderLabel,
                colorOverridesGender,
                skillRankLabel: patch.skillRankLabel,
                markerBadge: slicedBadge,
                ...(slicedBadge ? { markerBadgeSource: undefined } : {}),
                ...(nextFace ? { faceStamp: nextFace } : {}),
              };
              const figureScope = patch.figure3dScope ?? "all";
              if (
                figureScope === "cue" &&
                f.id !== formationIdForWrites
              ) {
                return withDancerFigure3d(
                  withMeta,
                  x.figure3d ?? "human"
                );
              }
              return withDancerFigure3d(
                withMeta,
                patch.figure3d ?? "human"
              );
            }),
          })),
        };
      });
    },
    [formationIdForWrites, dancerQuickEditId, setProject],
  );

  /** 範囲選択・Shift 複数選択の対象に、印の色を一括で当てる（名簿紐付け時は名簿の色も同期） */
  const applyBulkColorToDancerIds = useCallback(
    (targetIds: string[], colorIndex: number) => {
      if (!formationIdForWrites || targetIds.length === 0) return;
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      const idSet = new Set(targetIds);
      setProject((p) => {
        const form = p.formations.find((f) => f.id === formationIdForWrites);
        if (!form) return p;
        const targets = form.dancers.filter((d) => idSet.has(d.id));
        const colorById = new Map<string, number>();
        if (colorIndex === DANCER_COLOR_RANDOM) {
          const picks = randomDancerColorIndices(targets.length);
          targets.forEach((d, i) => colorById.set(d.id, picks[i]!));
        } else {
          const ci = modDancerColorIndex(colorIndex);
          targets.forEach((d) => colorById.set(d.id, ci));
        }
        const colorByCrewId = new Map<string, number>();
        for (const d of targets) {
          if (d.crewMemberId) {
            colorByCrewId.set(d.crewMemberId, colorById.get(d.id)!);
          }
        }
        const crews = p.crews.map((crew) => ({
          ...crew,
          members: crew.members.map((m) =>
            colorByCrewId.has(m.id)
              ? {
                  ...m,
                  colorIndex: colorByCrewId.get(m.id)!,
                  colorOverridesGender: true,
                }
              : m,
          ),
        }));
        return {
          ...p,
          crews,
          formations: p.formations.map((f) => {
            if (f.id !== formationIdForWrites) return f;
            return {
              ...f,
              dancers: f.dancers.map((d) =>
                colorById.has(d.id)
                  ? {
                      ...d,
                      colorIndex: colorById.get(d.id)!,
                      colorOverridesGender: true,
                    }
                  : d,
              ),
            };
          }),
        };
      });
    },
    [
      formationIdForWrites,
      setProject,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
    ],
  );

  const applySelectedMarkerSizePx = useCallback(
    (px: number) => {
      if (selectedDancerIds.length === 0) return;
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      const next = Math.max(MARKER_PX_MIN, Math.min(MARKER_PX_MAX, Math.round(px)));
      const idSet = new Set(selectedDancerIds);
      updateActiveFormation((f) => ({
        ...f,
        dancers: f.dancers.map((d) => (idSet.has(d.id) ? { ...d, sizePx: next } : d)),
      }));
    },
    [
      selectedDancerIds,
      updateActiveFormation,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
    ],
  );

  const handleCreateNextCue = useCallback(() => {
    if (!onCreateNextCue) return;
    cancelShapePreview();
    onCreateNextCue();
  }, [cancelShapePreview, onCreateNextCue]);

  const beginShapePreview = useCallback(
    (presetId: StageShapePresetId) => {
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      if (dancerQuickEditId) return;
      const persistDancers =
        writeFormation?.dancers ?? activeFormation?.dancers ?? [];
      const next = draftShapePreview({
        dancers: persistDancers,
        selectedIds: selectedDancerIds,
        presetId,
        layoutOpts: {
          dancerSpacingMm: project.dancerSpacingMm,
          stageWidthMm: project.stageWidthMm,
        },
      });
      if (!next) {
        showShapePreviewToast({
          kind: "error",
          title: "この形には配置できませんでした",
          description: "人数または間隔がステージに収まりません。",
        });
        return;
      }
      if (next.ignoredSpacing) {
        showShapePreviewToast({
          kind: "info",
          title: "間隔を詰めて配置しています",
          description:
            "このステージ幅では指定の最小間隔を守れないため、間隔制約を外して並べました。",
        });
      }
      setDepthPreviewById(null);
      setDepthPreviewPair(null);
      setRotationPreviewById(null);
      setRotationPreviewDir(null);
      setTidyPreviewById(null);
      setTidyPreviewActionId(null);
      setShapePreviewById(next.draft.positions);
      setShapePreviewMeta({
        presetId: next.draft.presetId,
        movementCostPct: next.draft.movementCostPct,
      });
      shapePreviewKeyRef.current = selectedDancerIds.join("\0");
    },
    [
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
      dancerQuickEditId,
      writeFormation,
      activeFormation,
      selectedDancerIds,
      project.dancerSpacingMm,
      project.stageWidthMm,
      showShapePreviewToast,
    ],
  );

  const beginLayoutPresetPreview = useCallback(
    (presetId: LayoutPresetId) => {
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      if (dancerQuickEditId) return;
      const persistDancers =
        writeFormation?.dancers ?? activeFormation?.dancers ?? [];
      const draft = draftLayoutPresetPreview({
        dancers: persistDancers,
        selectedIds: selectedDancerIds,
        presetId,
        layoutOpts: {
          dancerSpacingMm: project.dancerSpacingMm,
          stageWidthMm: project.stageWidthMm,
        },
        matchSource: prevCueDancers,
      });
      if (!draft) {
        showShapePreviewToast({
          kind: "error",
          title: "この形には配置できませんでした",
          description: "人数または間隔がステージに収まりません。",
        });
        return;
      }
      setDepthPreviewById(null);
      setDepthPreviewPair(null);
      setRotationPreviewById(null);
      setRotationPreviewDir(null);
      setTidyPreviewById(null);
      setTidyPreviewActionId(null);
      setShapePreviewById(draft.positions);
      setShapePreviewMeta({
        presetId: draft.presetId,
        movementCostPct: draft.movementCostPct,
      });
      shapePreviewKeyRef.current = selectedDancerIds.join("\0");
    },
    [
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
      dancerQuickEditId,
      writeFormation,
      activeFormation,
      selectedDancerIds,
      prevCueDancers,
      project.dancerSpacingMm,
      project.stageWidthMm,
      showShapePreviewToast,
    ],
  );

  const applyShapePreview = useCallback(() => {
    const preview = shapePreviewById?.size
      ? shapePreviewById
      : depthPreviewById?.size
        ? depthPreviewById
        : rotationPreviewById?.size
          ? rotationPreviewById
          : tidyPreviewById?.size
            ? tidyPreviewById
            : null;
    if (!preview) return;
    if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
      return;
    updateActiveFormation((f) => ({
      ...f,
      dancers: applyShapePositionsToDancers(f.dancers, preview),
    }));
    cancelShapePreview();
  }, [
    shapePreviewById,
    depthPreviewById,
    rotationPreviewById,
    tidyPreviewById,
    viewMode,
    stageInteractionsEnabled,
    playbackOrPreview,
    updateActiveFormation,
    cancelShapePreview,
  ]);

  const persistDancersForShape = writeFormation?.dancers ?? activeFormation?.dancers ?? [];
  const depthSwapInspect = useMemo(
    () => inspectFormationDepthSwap(persistDancersForShape, selectedDancerIds),
    [persistDancersForShape, selectedDancerIds],
  );
  const depthGroupMarks = useMemo(() => {
    if (!depthGuidesVisible) return [];
    if (stageEditMode !== "formation" && stageEditMode !== "group") return [];
    const marks = mapDancerDepthGroupMarks(
      persistDancersForShape,
      selectedDancerIds
    );
    const pos = new Map(
      dancersForStageMarkers.map((d) => [
        d.id,
        { xPct: d.xPct, yPct: d.yPct },
      ])
    );
    return layoutDepthGroupMarksOnStage(marks, pos);
  }, [
    depthGuidesVisible,
    stageEditMode,
    persistDancersForShape,
    selectedDancerIds,
    dancersForStageMarkers,
  ]);
  const handleDepthGuidesVisibleChange = useCallback((visible: boolean) => {
    setDepthGuidesVisible(visible);
  }, []);

  useEffect(() => {
    if (depthGuidesVisible) return;
    setRankPickSlot("a");
    setRankPickA([]);
    setRankPickB([]);
  }, [depthGuidesVisible]);

  const toggleRankPick = useCallback((index: number) => {
    const addOrRemove = (prev: number[]) =>
      prev.includes(index)
        ? prev.filter((i) => i !== index)
        : [...prev, index].sort((a, b) => a - b);
    if (rankPickSlot === "a") {
      setRankPickB((prev) => prev.filter((i) => i !== index));
      setRankPickA(addOrRemove);
      return;
    }
    setRankPickA((prev) => prev.filter((i) => i !== index));
    setRankPickB(addOrRemove);
  }, [rankPickSlot]);

  /** 列の前後交代はプレビューなしで即書き込み（1 操作 = Undo 1 手） */
  const beginDepthPreview = useCallback(
    (
      colA: number | readonly number[],
      colB: number | readonly number[]
    ): boolean => {
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return false;
      if (dancerQuickEditId) return false;
      const persistDancers =
        writeFormation?.dancers ?? activeFormation?.dancers ?? [];
      const a = Array.isArray(colA) ? [...colA] : [colA];
      const b = Array.isArray(colB) ? [...colB] : [colB];
      const byId = generateDepthSwapPreview(
        persistDancers,
        selectedDancerIds,
        a,
        b,
      );
      if (byId.size === 0) return false;
      cancelShapePreview();
      updateActiveFormation((f) => ({
        ...f,
        dancers: applyShapePositionsToDancers(f.dancers, byId),
      }));
      return true;
    },
    [
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
      dancerQuickEditId,
      writeFormation,
      activeFormation,
      selectedDancerIds,
      cancelShapePreview,
      updateActiveFormation,
    ],
  );

  const beginRotationPreview = useCallback(
    (direction: "cw" | "ccw") => {
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      if (dancerQuickEditId) return;
      const persistDancers =
        writeFormation?.dancers ?? activeFormation?.dancers ?? [];
      const next = draftPositionRotation(
        persistDancers,
        selectedDancerIds,
        direction
      );
      if (!next) return;
      setShapePreviewById(null);
      setShapePreviewMeta(null);
      setDepthPreviewById(null);
      setDepthPreviewPair(null);
      setTidyPreviewById(null);
      setTidyPreviewActionId(null);
      setRotationPreviewById(next.positions);
      setRotationPreviewDir(next.direction);
      shapePreviewKeyRef.current = selectedDancerIds.join("\0");
    },
    [
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
      dancerQuickEditId,
      writeFormation,
      activeFormation,
      selectedDancerIds,
    ],
  );

  const beginTidyPreview = useCallback(
    (actionId: StageTidyAction["id"]) => {
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      if (dancerQuickEditId) return;
      if (selectedDancerIds.length < 2) return;
      const persistDancers =
        writeFormation?.dancers ?? activeFormation?.dancers ?? [];
      const draft = draftTidyPreview(
        persistDancers,
        selectedDancerIds,
        actionId
      );
      if (!draft) {
        showShapePreviewToast({
          kind: "info",
          title: "すでに整っています",
          description: "この操作では立ち位置は変わりません。",
        });
        return;
      }
      setShapePreviewById(null);
      setShapePreviewMeta(null);
      setDepthPreviewById(null);
      setDepthPreviewPair(null);
      setRotationPreviewById(null);
      setRotationPreviewDir(null);
      setTidyPreviewById(draft.positions);
      setTidyPreviewActionId(draft.actionId);
      shapePreviewKeyRef.current = selectedDancerIds.join("\0");
    },
    [
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
      dancerQuickEditId,
      writeFormation,
      activeFormation,
      selectedDancerIds,
      showShapePreviewToast,
    ],
  );

  useEffect(() => {
    const key = selectedDancerIds.join("\0");
    const hasPreview = Boolean(
      (shapePreviewById && shapePreviewById.size > 0) ||
        (depthPreviewById && depthPreviewById.size > 0) ||
        (rotationPreviewById && rotationPreviewById.size > 0) ||
        (tidyPreviewById && tidyPreviewById.size > 0)
    );
    if (hasPreview && shapePreviewKeyRef.current && key !== shapePreviewKeyRef.current) {
      cancelShapePreview();
    }
  }, [selectedDancerIds, shapePreviewById, depthPreviewById, rotationPreviewById, tidyPreviewById, cancelShapePreview]);

  const applySelectedTransform = useCallback(
    (fn: (dancers: DancerSpot[], targetIds: string[]) => DancerSpot[]) => {
      if (selectedDancerIds.length < 2) return;
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      cancelShapePreview();
      // 反転: 1操作 = updateActiveFormation 1回 = Undo 1手
      updateActiveFormation((f) => ({
        ...f,
        dancers: fn(f.dancers, selectedDancerIds),
      }));
    },
    [
      selectedDancerIds,
      updateActiveFormation,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
      cancelShapePreview,
    ],
  );

  const applySelectedNameBelowFontPx = useCallback(
    (px: number) => {
      if (selectedDancerIds.length === 0) return;
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      const next = clampNameBelowFontPx(px);
      const idSet = new Set(selectedDancerIds);
      updateActiveFormation((f) => ({
        ...f,
        dancers: f.dancers.map((d) =>
          idSet.has(d.id) ? { ...d, nameBelowFontPx: next } : d
        ),
      }));
    },
    [
      selectedDancerIds,
      updateActiveFormation,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
    ],
  );

  /**
   * 名前を○の下にしているとき、選択した全員の○内表示をフォーメーション順で連番にする。
   */
  const applyBulkMarkerSequence = useCallback(
    (targetIds: string[], startNum: number) => {
      if (!formationIdForWrites || targetIds.length === 0) return;
      if (
        !dancerLabelBelow ||
        viewMode === "view" ||
        !stageInteractionsEnabled ||
        playbackOrPreview
      )
        return;
      if (!Number.isFinite(startNum)) return;
      let n = Math.floor(startNum);
      const idSet = new Set(targetIds);
      setProject((p) => {
        const form = p.formations.find((f) => f.id === formationIdForWrites);
        if (!form) return p;
        const ordered = form.dancers.filter((d) => idSet.has(d.id));
        if (ordered.length === 0) return p;
        const idToBadge = new Map<string, string>();
        for (const d of ordered) {
          idToBadge.set(d.id, String(n).slice(0, 3));
          n += 1;
        }
        return {
          ...p,
          formations: p.formations.map((f) => {
            if (f.id !== formationIdForWrites) return f;
            return {
              ...f,
              dancers: f.dancers.map((d) => {
                const b = idToBadge.get(d.id);
                if (b === undefined) return d;
                return { ...d, markerBadge: b, markerBadgeSource: undefined };
              }),
            };
          }),
        };
      });
    },
    [
      formationIdForWrites,
      setProject,
      dancerLabelBelow,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
    ],
  );

  /** 名前を○の下にしているとき、選択した全員の○内表示を同じ文字列にする。 */
  const applyBulkMarkerSame = useCallback(
    (targetIds: string[], badgeRaw: string) => {
      if (!formationIdForWrites || targetIds.length === 0) return;
      if (
        !dancerLabelBelow ||
        viewMode === "view" ||
        !stageInteractionsEnabled ||
        playbackOrPreview
      )
        return;
      const badge = sliceMarkerBadgeForStorage(badgeRaw) ?? "";
      if (!badge) return;
      const idSet = new Set(targetIds);
      setProject((p) => ({
        ...p,
        formations: p.formations.map((f) => {
          if (f.id !== formationIdForWrites) return f;
          return {
            ...f,
            dancers: f.dancers.map((d) =>
              idSet.has(d.id)
                ? { ...d, markerBadge: badge, markerBadgeSource: undefined }
                : d,
            ),
          };
        }),
      }));
    },
    [
      formationIdForWrites,
      setProject,
      dancerLabelBelow,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
    ],
  );

  /** 「名前は○の下」のとき、選択メンバーの○内を空欄（連番フォールバックなし）にする */
  const applyBulkMarkerClear = useCallback(
    (targetIds: string[]) => {
      if (!formationIdForWrites || targetIds.length === 0) return;
      if (
        !dancerLabelBelow ||
        viewMode === "view" ||
        !stageInteractionsEnabled ||
        playbackOrPreview
      )
        return;
      const idSet = new Set(targetIds);
      setProject((p) => ({
        ...p,
        formations: p.formations.map((f) => {
          if (f.id !== formationIdForWrites) return f;
          return {
            ...f,
            dancers: f.dancers.map((d) =>
              idSet.has(d.id)
                ? { ...d, markerBadge: "", markerBadgeSource: undefined }
                : d,
            ),
          };
        }),
      }));
    },
    [
      formationIdForWrites,
      setProject,
      dancerLabelBelow,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
    ],
  );

  /** 選択メンバーに表情スタンプを一括設定（null でクリア） */
  const applyBulkFaceStamp = useCallback(
    (
      targetIds: string[],
      stamp: import("../lib/dancerFaceStamp").DancerFaceStampId | null
    ) => {
      if (!formationIdForWrites || targetIds.length === 0) return;
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      const idSet = new Set(targetIds);
      setProject((p) => ({
        ...p,
        formations: p.formations.map((f) => {
          if (f.id !== formationIdForWrites) return f;
          return {
            ...f,
            dancers: f.dancers.map((d) => {
              if (!idSet.has(d.id)) return d;
              if (!stamp) {
                const { faceStamp: _removed, ...rest } = d;
                return rest;
              }
              return { ...d, faceStamp: stamp };
            }),
          };
        }),
      }));
    },
    [
      formationIdForWrites,
      setProject,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
    ],
  );

  /** 印の形を一括設定。scope=cue はこのキューだけ、all は同じ人を全キューで揃える */
  const applyBulkMarkerShape = useCallback(
    (
      targetIds: string[],
      shape: DancerMarkerShape,
      scope: DancerMarkerLookScope = "cue",
    ) => {
      if (!formationIdForWrites || targetIds.length === 0) return;
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      setProject((p) =>
        applyDancerMarkerLook(p, {
          formationId: formationIdForWrites,
          cueId: editCueId,
          dancerIds: targetIds,
          scope,
          patch: { kind: "shape", shape },
        }),
      );
    },
    [
      formationIdForWrites,
      editCueId,
      setProject,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
    ],
  );

  /** 印の向き（0〜359°）を一括設定。scope=cue はこのキューだけ、all は全キュー */
  const applyBulkFacingDeg = useCallback(
    (
      targetIds: string[],
      deg: number,
      scope: DancerMarkerLookScope = "cue",
    ) => {
      if (!formationIdForWrites || targetIds.length === 0) return;
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      setProject((p) =>
        applyDancerMarkerLook(p, {
          formationId: formationIdForWrites,
          cueId: editCueId,
          dancerIds: targetIds,
          scope,
          patch: { kind: "facing", deg },
        }),
      );
    },
    [
      formationIdForWrites,
      editCueId,
      setProject,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
    ],
  );

  /** 選択メンバーの性別を一括設定（null／空でクリア）。名簿紐付け時は名簿も同期 */
  const applyBulkGenderToDancerIds = useCallback(
    (targetIds: string[], genderLabel: string | null) => {
      if (!formationIdForWrites || targetIds.length === 0) return;
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      const idSet = new Set(targetIds);
      const nextGender =
        genderLabel && genderLabel.trim()
          ? genderLabel.trim().slice(0, 32)
          : undefined;
      setProject((p) => {
        const crewIds = new Set<string>();
        const form = p.formations.find((f) => f.id === formationIdForWrites);
        if (!form) return p;
        for (const d of form.dancers) {
          if (!idSet.has(d.id)) continue;
          if (d.crewMemberId) crewIds.add(d.crewMemberId);
        }
        return {
          ...p,
          crews: p.crews.map((crew) => ({
            ...crew,
            members: crew.members.map((m) =>
              crewIds.has(m.id)
                ? { ...m, genderLabel: nextGender, colorOverridesGender: undefined }
                : m
            ),
          })),
          formations: p.formations.map((f) => {
            if (f.id !== formationIdForWrites) return f;
            return {
              ...f,
              dancers: f.dancers.map((d) => {
                if (!idSet.has(d.id)) return d;
                const { genderLabel: _g, colorOverridesGender: _c, ...rest } = d;
                if (!nextGender) return rest;
                return { ...rest, genderLabel: nextGender };
              }),
            };
          }),
        };
      });
    },
    [
      formationIdForWrites,
      setProject,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
    ]
  );

  /** 選択メンバーの 3D フィギュア設定（このキューだけ / 全キュー） */
  const applyBulkFigure3dToDancerIds = useCallback(
    (
      targetIds: string[],
      figure3d: import("../lib/dancerFigure3d").DancerFigure3dId,
      scope: DancerFigure3dApplyScope = "all"
    ) => {
      if (!formationIdForWrites || targetIds.length === 0) return;
      if (viewMode === "view" || !stageInteractionsEnabled || playbackOrPreview)
        return;
      setProject((p) =>
        applyDancerFigure3d(p, {
          dancerIds: targetIds,
          formationId: formationIdForWrites,
          figure3d,
          scope,
        })
      );
    },
    [
      formationIdForWrites,
      setProject,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
    ]
  );

  /**
   * 「名前は○の下」のとき、○内を「センターからの距離」モードにする。
   * 印の中心 x と現在のステージ幅から毎回 5cm 刻みの整数（cm）で表示するので、隣同士間隔や横幅を変えても数字が追従する。
   */
  const applyBulkMarkerCenterDistance = useCallback(
    (targetIds: string[]) => {
      if (!formationIdForWrites || targetIds.length === 0) return;
      if (
        !dancerLabelBelow ||
        viewMode === "view" ||
        !stageInteractionsEnabled ||
        playbackOrPreview
      )
        return;
      const Wmm = effStageWidthMm ?? 0;
      if (!(Wmm > 0)) {
        window.alert(
          "ステージの横幅（メイン床の幅）が未設定のため、センターからの距離を入れられません。舞台設定で幅を入れてください。",
        );
        return;
      }
      const idSet = new Set(targetIds);
      setProject((p) => {
        const WInner = effStageWidthMm ?? p.stageWidthMm ?? 0;
        if (!(WInner > 0)) return p;
        return {
          ...p,
          formations: p.formations.map((f) => {
            if (f.id !== formationIdForWrites) return f;
            return {
              ...f,
              dancers: f.dancers.map((d) => {
                if (!idSet.has(d.id)) return d;
                return {
                  ...d,
                  markerBadgeSource: "centerDistance",
                  markerBadge: "",
                };
              }),
            };
          }),
        };
      });
    },
    [
      formationIdForWrites,
      setProject,
      dancerLabelBelow,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
      effStageWidthMm,
    ],
  );

  const arrangeAnchorDancerId =
    stageContextMenu?.kind === "dancer"
      ? stageContextMenu.dancerId
      : dancerSelectionSheetOpen && primarySelectedDancer
        ? primarySelectedDancer.id
        : null;

  const applyDancerArrange = useCallback(
    (fn: (dancers: DancerSpot[], targetIds: string[]) => DancerSpot[]) => {
      if (
        !writeFormation ||
        viewMode === "view" ||
        stageInteractionsEnabled === false ||
        playbackOrPreview
      )
        return;
      if (!arrangeAnchorDancerId) return;
      const targetIds = resolveArrangeTargetIds(
        arrangeAnchorDancerId,
        selectedDancerIds,
      );
      updateActiveFormation((f) => ({
        ...f,
        dancers: fn(
          enrichDancerSpotsFromCrew(f.dancers, project.crews),
          targetIds
        ),
      }));
      setStageContextMenu(null);
      setDancerSelectionSheetOpen(false);
    },
    [
      writeFormation,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
      arrangeAnchorDancerId,
      selectedDancerIds,
      updateActiveFormation,
      project.crews,
    ],
  );

  /** 位置の形を保った入れ替え（2人以上必須） */
  const applyPermuteArrange = useCallback(
    (fn: (dancers: DancerSpot[], targetIds: string[]) => DancerSpot[]) => {
      if (!arrangeAnchorDancerId) return;
      const targetIds = resolveArrangeTargetIds(
        arrangeAnchorDancerId,
        selectedDancerIds,
      );
      if (targetIds.length < 2) {
        window.alert(
          "いまの立ち位置のままの並び替えは、対象を 2 人以上選んでください。",
        );
        setStageContextMenu(null);
        setDancerSelectionSheetOpen(false);
        return;
      }
      applyDancerArrange(fn);
    },
    [arrangeAnchorDancerId, selectedDancerIds, applyDancerArrange],
  );

  const applySelectedArrange = useCallback(
    (fn: (dancers: DancerSpot[], targetIds: string[]) => DancerSpot[]) => {
      if (
        !writeFormation ||
        viewMode === "view" ||
        stageInteractionsEnabled === false ||
        playbackOrPreview
      )
        return;
      const targetIds = [...selectedDancerIds];
      if (targetIds.length < 2) {
        window.alert("対象を 2 人以上選んでください。");
        return;
      }
      updateActiveFormation((f) => ({
        ...f,
        dancers: fn(
          enrichDancerSpotsFromCrew(f.dancers, project.crews),
          targetIds
        ),
      }));
    },
    [
      writeFormation,
      viewMode,
      stageInteractionsEnabled,
      playbackOrPreview,
      selectedDancerIds,
      updateActiveFormation,
      project.crews,
    ],
  );

  const applySelectedPermute = useCallback(
    (fn: (dancers: DancerSpot[], targetIds: string[]) => DancerSpot[]) => {
      if (selectedDancerIds.length < 2) {
        window.alert(
          "いまの立ち位置のままの並び替えは、対象を 2 人以上選んでください。",
        );
        return;
      }
      applySelectedArrange(fn);
    },
    [selectedDancerIds.length, applySelectedArrange],
  );

  const handleSwapSelectedPair = useCallback(() => {
    if (
      viewMode === "view" ||
      playbackOrPreview ||
      stageInteractionsEnabled === false ||
      selectedDancerIds.length !== 2
    ) {
      return;
    }
    applySelectedArrange((dancers, ids) =>
      swapTwoDancerPositions(dancers, ids)
    );
  }, [
    viewMode,
    playbackOrPreview,
    stageInteractionsEnabled,
    selectedDancerIds.length,
    applySelectedArrange,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "x" && e.key !== "X") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.isContentEditable)
      ) {
        return;
      }
      if (selectedDancerIds.length !== 2) return;
      e.preventDefault();
      handleSwapSelectedPair();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedDancerIds.length, handleSwapSelectedPair]);

  const contextMenuStyle: CSSProperties | null = stageContextMenu
    ? computeStageContextMenuStyle(stageContextMenu)
    : null;

  const dancerMenuInteractionDisabled =
    viewMode === "view" ||
    !stageInteractionsEnabled ||
    Boolean(playbackDancers) ||
    Boolean(previewDancers);

  const dancerContextMenuShared = useMemo(
    () => ({
      selectedDancerIds,
      formationDancers: stageDancersForLookup,
      menuInteractionDisabled: dancerMenuInteractionDisabled,
      rawDancerLabelPosition: project.dancerLabelPosition,
      dancerLabelBelow,
      setProject,
      duplicateDancerIds,
      removeDancersByIds,
      applyBulkColorToDancerIds,
      applyBulkMarkerClear,
      applyBulkMarkerSequence,
      applyBulkMarkerSame,
      applyBulkMarkerCenterDistance,
      applyBulkGenderToDancerIds,
      applyBulkFigure3dToDancerIds,
      applyPermuteArrange,
      applyDancerArrange,
      prevCueDancers,
      travelMatchOptions,
    }),
    [
      selectedDancerIds,
      stageDancersForLookup,
      dancerMenuInteractionDisabled,
      project.dancerLabelPosition,
      dancerLabelBelow,
      setProject,
      duplicateDancerIds,
      removeDancersByIds,
      applyBulkColorToDancerIds,
      applyBulkMarkerClear,
      applyBulkMarkerSequence,
      applyBulkMarkerSame,
      applyBulkMarkerCenterDistance,
      applyBulkGenderToDancerIds,
      applyBulkFigure3dToDancerIds,
      applyPermuteArrange,
      applyDancerArrange,
      prevCueDancers,
      travelMatchOptions,
    ],
  );

  const handleOpenSelectionMenu = useCallback(() => {
    if (dancerMenuInteractionDisabled) return;
    if (selectedDancerIds.length < 2) return;
    setShowStageDancerColorToolbar(true);
    setStageContextMenu(null);
    setDancerSelectionSheetOpen(true);
  }, [dancerMenuInteractionDisabled, selectedDancerIds.length]);

  /** 1人選択ツールバーの「⋯」：既存の右クリック小窓を開く */
  const handleOpenToolbarMore = useCallback(() => {
    if (dancerMenuInteractionDisabled) return;
    if (selectedDancerIds.length >= 2) {
      handleOpenSelectionMenu();
      return;
    }
    const d = primarySelectedDancer;
    const el = stageMainFloorRef.current;
    if (!d || !el) return;
    const r = el.getBoundingClientRect();
    setShowStageDancerColorToolbar(true);
    setDancerSelectionSheetOpen(false);
    setStageContextMenu({
      kind: "dancer",
      clientX: r.left + (d.xPct / 100) * r.width,
      clientY: r.top + (d.yPct / 100) * r.height,
      dancerId: d.id,
    });
  }, [
    dancerMenuInteractionDisabled,
    selectedDancerIds.length,
    handleOpenSelectionMenu,
    primarySelectedDancer,
    stageMainFloorRef,
  ]);

  const handlePickDockQuickSection = useCallback(
    (section: "shape" | "display" | "sort") => {
      requestStageEditRightPane();
      dockSectionRequestIdRef.current += 1;
      setDockSectionRequest({
        requestId: dockSectionRequestIdRef.current,
        section,
      });
    },
    []
  );

  /** ステージ床右クリック → クイック一覧（照明追加含む）。色バーは出さない。 */
  const handleContextMenuFloor = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      if (viewMode === "view") return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest?.(
          "input, textarea, select, [contenteditable='true'], [data-set-piece]"
        )
      ) {
        return;
      }
      /** 雛形プレビュー中などで印が pointer-events:none でも、ブラウザ標準メニューは出さない */
      e.preventDefault();
      e.stopPropagation();
      if (!stageInteractionsEnabled || playbackDancers) return;
      const anchorId =
        primarySelectedDancer?.id ?? selectedDancerIds[0] ?? null;
      if (anchorId && selectedDancerIds.length >= 1) {
        stageLightMenuPointRef.current = {
          clientX: e.clientX,
          clientY: e.clientY,
        };
        setStageContextMenu({
          kind: "dancerDock",
          clientX: e.clientX,
          clientY: e.clientY,
          dancerId: anchorId,
        });
        return;
      }
      stageLightMenuPointRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
      };
      setStageContextMenu({
        kind: "floor",
        clientX: e.clientX,
        clientY: e.clientY,
      });
    },
    [
      viewMode,
      stageInteractionsEnabled,
      playbackDancers,
      selectedDancerIds,
      primarySelectedDancer?.id,
    ]
  );

  const focusEditCueForLighting = useCallback(() => {
    if (!editCueId) return;
    const cue = project.cues.find((c) => c.id === editCueId);
    if (!cue) return;
    const mid = (cue.tStartSec + cue.tEndSec) / 2;
    usePlaybackUiStore.getState().setIsPlaying(false);
    usePlaybackUiStore.getState().setCurrentTimeSec(mid);
    try {
      playbackEngine.pause();
      playbackEngine.seek(mid);
    } catch {
      /* ignore */
    }
  }, [editCueId, project.cues]);

  const handleAddLightFromContextMenu = useCallback(
    (kindRaw: string) => {
      if (viewMode === "view") {
        window.alert("閲覧モードでは照明を追加できません。");
        return;
      }
      if (lightsLockedByPlayback) {
        window.alert(
          "再生中は照明を追加できません。停止してから追加してください。"
        );
        return;
      }
      const kind = kindRaw as StageLightKind;
      if (!(kind in STAGE_LIGHT_KIND_LABELS)) return;

      let addedId: string | null = null;
      setProject((p) => {
        if (!p || p.viewMode === "view") return p;
        const existing = p.stageLights ?? [];
        const L = createDefaultStageLight(kind);
        L.label = nextLightLabel(kind, existing);
        L.color = BASIC_STAGE_LIGHT_COLORS[kind] ?? L.color;
        if (editCueId) {
          L.cueId = editCueId;
          L.tStartSec = null;
          L.tEndSec = null;
        }

        const same = existing.filter((x) => x.kind === kind);
        if (kind === "sideSpot") {
          L.xPct = same.length % 2 === 0 ? 12 : 88;
          L.yPct = 40 + (same.length % 5) * 8;
        } else if (kind === "footlight") {
          L.yPct = 90;
          L.xPct = 20 + (same.length % 5) * 15;
        } else if (
          kind === "suspension" ||
          kind === "backlight" ||
          kind === "pinSpot"
        ) {
          L.xPct = Math.min(85, 25 + (same.length % 4) * 18);
          L.yPct = Math.min(80, L.yPct + (same.length % 3) * 10);
        }

        const point = stageLightMenuPointRef.current;
        const menu = stageContextMenu;
        const floor = stageMainFloorRef.current;
        const clientX = point?.clientX ?? menu?.clientX;
        const clientY = point?.clientY ?? menu?.clientY;
        if (
          floor &&
          typeof clientX === "number" &&
          typeof clientY === "number"
        ) {
          const r = floor.getBoundingClientRect();
          if (r.width > 1 && r.height > 1) {
            L.xPct = Math.max(
              5,
              Math.min(95, ((clientX - r.left) / r.width) * 100)
            );
            L.yPct = Math.max(
              5,
              Math.min(95, ((clientY - r.top) / r.height) * 100)
            );
          }
        }

        lastStageLightTemplateRef.current = L;
        addedId = L.id;
        return { ...p, stageLights: [...existing, L] };
      });
      if (addedId) {
        setStageLightsVisibleOnStage(true);
        focusEditCueForLighting();
        onSelectStageLightId?.(addedId);
      }
    },
    [
      setProject,
      onSelectStageLightId,
      viewMode,
      lightsLockedByPlayback,
      editCueId,
      stageContextMenu,
      stageMainFloorRef,
      focusEditCueForLighting,
      setStageLightsVisibleOnStage,
    ]
  );

  /** 直前キューの照明を、いま選択中のキューへ適用 */
  const handleApplyPreviousCueLightsFromContextMenu = useCallback(() => {
    if (viewMode === "view" || lightsLockedByPlayback) return;
    if (!editCueId) {
      window.alert("キューを選択してから実行してください。");
      return;
    }
    const sorted = sortCuesByStart(project.cues);
    const i = sorted.findIndex((c) => c.id === editCueId);
    if (i <= 0) {
      window.alert("直前のキューがありません。");
      return;
    }
    const prevId = sorted[i - 1]!.id;
    const existing = project.stageLights ?? [];
    if (!existing.some((L) => L.cueId === prevId)) {
      window.alert("直前のキューに照明がありません。");
      return;
    }
    const next = replaceCueLightsFromPreviousCue(existing, prevId, editCueId);
    setProject((p) => {
      if (!p || p.viewMode === "view") return p;
      return { ...p, stageLights: next };
    });
    setStageLightsVisibleOnStage(true);
    focusEditCueForLighting();
  }, [
    setProject,
    viewMode,
    lightsLockedByPlayback,
    editCueId,
    project.cues,
    project.stageLights,
    focusEditCueForLighting,
    setStageLightsVisibleOnStage,
  ]);

  /** 基本照明一式をいまのキューへ置く */
  const handleAddBasicLightsFromContextMenu = useCallback(() => {
    if (viewMode === "view" || lightsLockedByPlayback) return;
    if (!editCueId) {
      window.alert("キューを選択してから実行してください。");
      return;
    }
    const existing = project.stageLights ?? [];
    const next = replaceCueWithBasicStageLights(existing, editCueId);
    setProject((p) => {
      if (!p || p.viewMode === "view") return p;
      return { ...p, stageLights: next };
    });
    setStageLightsVisibleOnStage(true);
    focusEditCueForLighting();
  }, [
    setProject,
    viewMode,
    lightsLockedByPlayback,
    editCueId,
    project.stageLights,
    focusEditCueForLighting,
    setStageLightsVisibleOnStage,
  ]);

  /** プリセット一覧を開いて、いまのキューへ一括適用 */
  const handleOpenLightingPresetPickerFromContextMenu = useCallback(() => {
    if (viewMode === "view" || lightsLockedByPlayback) return;
    if (!editCueId) {
      window.alert("キューを選択してから実行してください。");
      return;
    }
    const presets = listLightingPresets();
    if (presets.length === 0) {
      window.alert(
        "保存済みの照明プリセットがありません。照明設定から「プリセットに保存」してください。"
      );
      return;
    }
    setLightingPresetPickerList(presets);
    setLightingPresetPickerOpen(true);
  }, [viewMode, lightsLockedByPlayback, editCueId]);

  const handlePickLightingPresetFromContextMenu = useCallback(
    (preset: LightingPresetItem) => {
      setLightingPresetPickerOpen(false);
      setLightingPresetPickerList([]);
      if (viewMode === "view" || lightsLockedByPlayback) return;
      if (!editCueId) {
        window.alert("キューを選択してから実行してください。");
        return;
      }
      setProject((p) => {
        if (!p || p.viewMode === "view") return p;
        const result = replaceLightsFromPresetDetailed(
          p.stageLights ?? [],
          editCueId,
          preset
        );
        return { ...p, stageLights: result.lights };
      });
      setStageLightsVisibleOnStage(true);
      focusEditCueForLighting();
    },
    [
      setProject,
      viewMode,
      lightsLockedByPlayback,
      editCueId,
      setStageLightsVisibleOnStage,
      focusEditCueForLighting,
    ]
  );

  /** 直近に追加／選択した照明と同じ設定で、クリック位置に追加 */
  const handleAddPreviousLightFromContextMenu = useCallback(() => {
    if (viewMode === "view" || lightsLockedByPlayback) return;

    let addedId: string | null = null;
    setProject((p) => {
      if (!p || p.viewMode === "view") return p;
      const existing = p.stageLights ?? [];
      const fromTemplate = lastStageLightTemplateRef.current;
      const fromSelected =
        selectedStageLightId != null
          ? existing.find((x) => x.id === selectedStageLightId)
          : undefined;
      const src = fromTemplate ?? fromSelected ?? existing[existing.length - 1];
      if (!src) return p;

      const L: StageLightFixture = {
        ...src,
        id: crypto.randomUUID(),
        label: `${(src.label ?? STAGE_LIGHT_KIND_LABELS[src.kind]).replace(
          /\s*コピー\d*$/,
          ""
        )}`,
      };
      if (editCueId) {
        L.cueId = editCueId;
        L.tStartSec = null;
        L.tEndSec = null;
      }
      const point = stageLightMenuPointRef.current;
      const menu = stageContextMenu;
      const floor = stageMainFloorRef.current;
      const clientX = point?.clientX ?? menu?.clientX;
      const clientY = point?.clientY ?? menu?.clientY;
      if (
        floor &&
        typeof clientX === "number" &&
        typeof clientY === "number"
      ) {
        const r = floor.getBoundingClientRect();
        if (r.width > 1 && r.height > 1) {
          L.xPct = Math.max(
            5,
            Math.min(95, ((clientX - r.left) / r.width) * 100)
          );
          L.yPct = Math.max(
            5,
            Math.min(95, ((clientY - r.top) / r.height) * 100)
          );
        }
      } else {
        L.xPct = Math.min(95, src.xPct + 4);
        L.yPct = Math.min(95, src.yPct + 4);
      }
      lastStageLightTemplateRef.current = L;
      addedId = L.id;
      return { ...p, stageLights: [...existing, L] };
    });
    if (addedId) {
      setStageLightsVisibleOnStage(true);
      focusEditCueForLighting();
      onSelectStageLightId?.(addedId);
    }
  }, [
    setProject,
    onSelectStageLightId,
    viewMode,
    lightsLockedByPlayback,
    selectedStageLightId,
    editCueId,
    stageContextMenu,
    stageMainFloorRef,
    focusEditCueForLighting,
    setStageLightsVisibleOnStage,
  ]);

  const previousLightAddHint = useMemo(() => {
    const existing = project.stageLights ?? [];
    const fromTemplate = lastStageLightTemplateRef.current;
    const fromSelected =
      selectedStageLightId != null
        ? existing.find((x) => x.id === selectedStageLightId)
        : undefined;
    const src = fromTemplate ?? fromSelected ?? existing[existing.length - 1];
    if (!src) return null;
    return src.label?.trim() || STAGE_LIGHT_KIND_LABELS[src.kind];
  }, [project.stageLights, selectedStageLightId, stageContextMenu]);

  useEffect(() => {
    if (selectedDancerIds.length < 2) {
      setDancerSelectionSheetOpen(false);
    }
  }, [selectedDancerIds.length]);

  const handleSetPieceBodyContextMenu = useCallback(
    (e: ReactMouseEvent<HTMLButtonElement>, piece: SetPiece) => {
      e.preventDefault();
      e.stopPropagation();
      setSelectedSetPieceId(piece.id);
      setStageContextMenu({
        kind: "setPiece",
        clientX: e.clientX,
        clientY: e.clientY,
        pieceId: piece.id,
      });
    },
    [],
  );

  const handleSetPieceToggleInterpolate = useCallback(
    (p: SetPiece) => {
      updateActiveFormation((f) => ({
        ...f,
        setPieces: (f.setPieces ?? []).map((x) =>
          x.id === p.id ? { ...x, interpolateInGaps: !x.interpolateInGaps } : x,
        ),
      }));
    },
    [updateActiveFormation],
  );

  const stageSetPieceElements = useSetPieceBlockElements({
    pieces: stageSetPieces,
    coord: "stage",
    selectedSetPieceId,
    setPiecesEditable,
    snapGrid,
    viewMode,
    playbackOrPreview,
    onBodyPointerDown: handlePointerDownSetPiece,
    onBodyContextMenu: handleSetPieceBodyContextMenu,
    onToggleInterpolateInGaps: handleSetPieceToggleInterpolate,
    onResizePointerDown: handlePointerDownSetPieceResize,
    onRotatePointerDown: handlePointerDownSetPieceRotate,
  });

  const screenSetPieceElements = useSetPieceBlockElements({
    pieces: screenSetPieces,
    coord: "screen",
    selectedSetPieceId,
    setPiecesEditable,
    snapGrid,
    viewMode,
    playbackOrPreview,
    onBodyPointerDown: handlePointerDownSetPiece,
    onBodyContextMenu: handleSetPieceBodyContextMenu,
    onToggleInterpolateInGaps: handleSetPieceToggleInterpolate,
    onResizePointerDown: handlePointerDownSetPieceResize,
    onRotatePointerDown: handlePointerDownSetPieceRotate,
  });

  const stageDancerMarkerElements = useStageDancerMarkerElements({
    dancersForStageMarkers,
    effectiveMarkerPx,
    effectiveFacingDeg,
    resolveNameBelowFontPx,
    bulkHideDancerGlyphs,
    playbackOrPreview,
    selectedDancerIds,
    effStageWidthMm,
    dancerLabelBelow,
    nameBelowClearanceExtraPx,
    rot,
    mmLabel,
    snapGrid,
    handlePointerDownDancer,
    viewMode,
    playbackDancers,
    previewDancers,
    stageInteractionsEnabled,
    dancerQuickEditId,
    setShowStageDancerColorToolbar,
    setStageContextMenu,
    setDancerQuickEditId,
    setSelectedDancerIds,
    studentViewerFocus,
  });

  const screenOverlayOpen = Boolean(
    viewportTextOverlayRoot &&
    (screenFloorTexts.length > 0 ||
      floorTextPlaceSession ||
      screenSetPieces.length > 0),
  );

  const stageBoardExportColumn: StageExportRootColumnProps =
    // eslint-disable-next-line react-hooks/refs -- refs are forwarded into props; build does not read `.current`
    buildStageBoardExportColumnProps({
      /* エクスポート列メタ（プレビュー・人数・回転・花道・形状フラグ） */
      previewDancers,
      displayDancers,
      stageRotationDeg: rot,
      hanamichiEnabled,
      stageShapeActive,
      hanamichiDepthPct,
      /* メイン床：シェル寸法・床パネル */
      shellDims: {
        showShell,
        Bmm,
        Dmm,
        Wmm,
        Smm,
        rotationDeg: rot,
        labelScreenKeepUpright,
      },
      stageMainFloorRef,
      isPlaying,
      trimStartSec: project.trimStartSec,
      stopPlaybackOnFloorTap:
        viewMode !== "view" && !enablePinchViewport,
      onPointerDownFloor: handlePointerDownFloor,
      onContextMenuFloor: handleContextMenuFloor,
      mainFloorStyle,
      setPiecesEditable,
      /* 床マークアップ浮遊ツール（setPiecesEditable 時のみ有効） */
      floorMarkupToolbarWhenEditable: {
        hideFloorMarkupFloatingToolbars,
        textPanelPortalTarget,
        floorMarkupTool,
        setFloorMarkupTool,
        floorTextEditId,
        setFloorTextEditId,
        floorTextDraft,
        setFloorTextDraft,
        updateActiveFormation,
        floorLineSessionRef,
        setFloorLineDraft,
        setFloorTextInlineRect,
        onAddTemplateText: handleAddTemplateText,
        floorTextEditIsGlobal: floorTextEditId != null
          ? (globalFloorMarkup ?? []).some((x) => x.id === floorTextEditId)
          : floorTextDraft.scope === "global",
        onUpdateGlobalMarkup: onUpdateGlobalFloorMarkup,
        floorLineScope,
        setFloorLineScope,
      },
      /* 床下オーバーレイ（形状・格子・ガイド・床線／テキスト） */
      baseOverlaysWithoutShow: {
        stageShapeActive,
        stageShapeMaskPath,
        stageShapeSvgPoints,
        hasStageDims,
        showStageMmGridOverlay,
        mmSnapGrid,
        stageGridLinesVertical,
        stageGridLinesHorizontal,
        guideLineDrawMarks,
        alignGuides,
        stageHesoVisible,
        stageCenterMarks,
        activeStageLights,
        stageMainFloorRef,
        displayFloorMarkup,
        displayFloorLines,
        globalFloorMarkup: globalFloorMarkup ?? undefined,
        onRemoveGlobalFloorMarkupById: removeGlobalFloorMarkupById,
        floorLineDraft,
        floorMarkupTool,
        setPiecesEditable,
        onRemoveFloorLineById: removeFloorLineById,
        textShared: floorTextMarkupSharedProps,
        floorTextPlaceSession: floorTextPlaceSession ?? null,
        viewportTextOverlayRoot,
        playbackOrPreview,
        onFloorTextPlaceSessionChange,
        onFloorTextPlacePreviewPointerDown:
          handleFloorTextPlacePreviewPointerDown,
        floorTextDraftGhost: floorMarkupTool === "text" ? floorTextDraft : null,
        floorTextGhostPos: floorGhostPos,
        hideFloorText: hideStageFloorTextMarkup,
      },
      showStageFloorMarkup:
        displayFloorLines.length > 0 ||
        !!floorLineDraft ||
        floorMarkupTool === "line" ||
        floorMarkupTool === "erase" ||
        (!hideStageFloorTextMarkup &&
          (displayFloorMarkup.some((m) => m.kind === "text") ||
            (globalFloorMarkup ?? []).some((m) => m.kind === "text") ||
            floorMarkupTool === "text")),
      /* 大道具：最背面レイヤーとして StageShellWithMainFloor に直接渡す */
      setPieceElements: stageSetPieceElements,
      /* 操作層（ダンサー印・マーキー等） */
      interaction: {
        selectionBox,
        groupRotateGuideDeltaDeg,
        playbackOrPreview,
        viewMode,
        stageInteractionsEnabled,
        marquee,
        primarySelectedDancer,
        effectiveMarkerPx,
        effectiveFacingDeg,
        onGroupBoxHandlePointerDown: handlePointerDownGroupBoxHandle,
        onOpenSelectionMenuClick: handleOpenSelectionMenu,
        selectedDancerIds,
        onGroupRotatePointerDown: handlePointerDownMarkerRotate,
        dragGhostById,
        stageDancerById,
        bulkHideDancerGlyphs,
        dancerLabelBelow,
        stageDancerIndexById,
        effStageWidthMm: effStageWidthMm ?? 0,
        nameBelowClearanceExtraPx,
        resolveNameBelowFontPx,
        rot,
        dancerMarkerElements: stageDancerMarkerElements,
        onMarkerResizePointerDown: handlePointerDownMarkerResize,
        onNameBelowFontResizePointerDown: handlePointerDownNameBelowFontResize,
        onDeleteSelectedDancers: handleDeleteSelectedDancers,
        tapStageToEditLayout,
        onTapEditOverlayPointerDown: handleTapOverlayPointerDown,
        depthGroupMarks,
        depthRankSelectedA: rankPickA,
        depthRankSelectedB: rankPickB,
        onDepthRankSelect: toggleRankPick,
      },
      architectureInteractiveOverlay: (() => {
        const sleeve =
          sleeveMarks.length > 0 &&
          typeof stageDepthMm === "number" &&
          typeof stageWidthMm === "number" ? (
            <StageSleeveCurtainOverlay
              marks={sleeveMarks}
              curtains={sleeveCurtains}
              stageDepthMm={stageDepthMm}
              stageWidthMm={stageWidthMm}
              sideStageMm={typeof sideStageMm === "number" ? sideStageMm : 0}
              floorRef={stageMainFloorRef}
              editable={sleeveEditable}
              onChangeCurtains={(next) => onSleeveCurtainsChange?.(next)}
            />
          ) : null;
        const centerMarksEdit =
          centerMarksEditable && stageCenterMarks.length > 0 ? (
            <StageCenterMarkOverlay
              marks={stageCenterMarks}
              floorRef={stageMainFloorRef}
              editable
              onChangeMarks={(next) => onCenterMarksChange?.(next)}
              onGestureBegin={onGestureHistoryBegin}
              onGestureEnd={onGestureHistoryEnd}
            />
          ) : null;
        const lightsEdit =
          stageLightsEditable && activeStageLights.length > 0 ? (
            <StageLightingOverlay
              lights={activeStageLights}
              allLights={project.stageLights ?? []}
              handlesOnly
              editable
              selectedId={selectedStageLightId}
              onSelectId={onSelectStageLightId}
              onChangeLights={(nextActive) => {
                if (!onStageLightsChange) return;
                const byId = new Map(nextActive.map((L) => [L.id, L]));
                const merged = (project.stageLights ?? []).map(
                  (L) => byId.get(L.id) ?? L
                );
                onStageLightsChange(merged);
              }}
              onChangeAllLights={(next) => onStageLightsChange?.(next)}
              onGestureBegin={onGestureHistoryBegin}
              onGestureEnd={onGestureHistoryEnd}
              floorRef={stageMainFloorRef}
            />
          ) : null;
        const lightsHiddenChip =
          !stageLightsVisibleOnStage &&
          viewMode !== "view" &&
          (project.stageLights?.length ?? 0) > 0 ? (
            <button
              type="button"
              onClick={() => setStageLightsVisibleOnStage(true)}
              title="舞台上の照明を再表示"
              style={{
                position: "absolute",
                top: 8,
                right: 8,
                zIndex: 40,
                padding: "6px 10px",
                borderRadius: 8,
                border: "1px solid rgba(251,191,36,0.55)",
                background: "rgba(15,23,42,0.92)",
                color: "#fbbf24",
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
                boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
                pointerEvents: "auto",
              }}
            >
              照明：非表示中（タップで再表示）
            </button>
          ) : null;
        if (!sleeve && !centerMarksEdit && !lightsEdit && !lightsHiddenChip)
          return null;
        return (
          <>
            {sleeve}
            {centerMarksEdit}
            {lightsEdit}
            {lightsHiddenChip}
          </>
        );
      })(),
    } satisfies BuildStageBoardExportColumnInput);

  // 移動軌跡: 動線表示トグル ON のときのみ（選択中の自動点線は出さない）
  {
    const highlightId =
      studentViewerFocus?.kind === "one"
        ? studentViewerFocus.crewMemberId
        : null;
    if (showMotionArrows && nextCueDancers) {
      stageBoardExportColumn.mainFloor.motionArrowsOverlay = (
        <StageMotionArrowsOverlay
          fromDancers={displayDancers}
          toDancers={nextCueDancers}
          selectedDancerIds={selectedDancerIds}
          showAll
          highlightCrewMemberId={highlightId}
        />
      );
    } else if (showMotionArrows) {
      stageBoardExportColumn.mainFloor.motionArrowsOverlay = (
        <StageMotionArrowsOverlay
          formations={project.formations}
          activeFormationId={activeFormationId}
          selectedDancerIds={selectedDancerIds}
          showAll
          highlightCrewMemberId={highlightId}
        />
      );
    }
  }
  if (prevCueCompareMarks.length > 0) {
    const existing = stageBoardExportColumn.mainFloor.motionArrowsOverlay;
    stageBoardExportColumn.mainFloor.motionArrowsOverlay = (
      <>
        <StagePrevCueCompareOverlay
          marks={prevCueCompareMarks}
          showMotionArrows={prevCueMotionViewOn}
        />
        {existing}
      </>
    );
  }

  const showStageEditDock =
    canStageBulkTools &&
    Boolean(primarySelectedDancer) &&
    selectedDancerIds.length >= 1 &&
    !marquee;

  useEffect(() => {
    if (!showStageEditDock || stageEditDockHost) return;
    requestStageEditRightPane();
  }, [showStageEditDock, stageEditDockHost]);

  const stageEditDock = showStageEditDock && primarySelectedDancer ? (
    <StageDancerContextToolbar
      placement={stageEditDockHost ? "side" : "floor"}
      dancerLabel={primarySelectedDancer.label || "立ち位置"}
      selectedCount={selectedDancerIds.length}
      editMode={stageEditMode}
      cueOrdinal={editCueOrdinal}
      markerPx={effectiveMarkerPx(primarySelectedDancer)}
      colorIndex={primarySelectedDancer.colorIndex}
      nameFontPx={resolveNameBelowFontPx(
        primarySelectedDancer,
        effectiveMarkerPx(primarySelectedDancer)
      )}
      dancerLabelBelow={dancerLabelBelow}
      onNameFontChange={applySelectedNameBelowFontPx}
      onMarkerSizeChange={applySelectedMarkerSizePx}
      onColorChange={(i) =>
        applyBulkColorToDancerIds(selectedDancerIds, i)
      }
      dockSectionRequest={dockSectionRequest}
      onDuplicateSelection={(placement) =>
        duplicateDancerIds(selectedDancerIds, placement)
      }
      onOpenMore={handleOpenToolbarMore}
      onCreateNextCue={
        stageEditMode === "formation" ? handleCreateNextCue : undefined
      }
      onSizeGestureBegin={onGestureHistoryBegin}
      onSizeGestureEnd={onGestureHistoryEnd}
      onNudge={nudgeSelectedDancers}
      onAlign={(edge) =>
        applySelectedTransform((dancers, ids) =>
          alignSelectedDancers(dancers, ids, edge)
        )
      }
      onDistribute={(axis) =>
        applySelectedTransform((dancers, ids) =>
          distributeSelectedDancers(dancers, ids, axis)
        )
      }
      onFlip={(axis) =>
        applySelectedTransform((dancers, ids) =>
          flipSelectedDancers(dancers, ids, axis)
        )
      }
      onPermuteSelection={applySelectedPermute}
      onArrangeSelection={applySelectedArrange}
      selectedDancerIds={selectedDancerIds}
      rawDancerLabelPosition={project.dancerLabelPosition}
      setProject={setProject}
      applyBulkColorToDancerIds={applyBulkColorToDancerIds}
      applyBulkMarkerClear={applyBulkMarkerClear}
      applyBulkMarkerSequence={applyBulkMarkerSequence}
      applyBulkMarkerSame={applyBulkMarkerSame}
      applyBulkMarkerCenterDistance={applyBulkMarkerCenterDistance}
      applyBulkFaceStamp={applyBulkFaceStamp}
      applyBulkGenderToDancerIds={applyBulkGenderToDancerIds}
      applyBulkFigure3dToDancerIds={applyBulkFigure3dToDancerIds}
      applyBulkMarkerShape={applyBulkMarkerShape}
      applyBulkFacingDeg={applyBulkFacingDeg}
      allDancerIds={(writeFormation?.dancers ?? activeFormation?.dancers ?? []).map(
        (d) => d.id
      )}
      primaryMarkerShape={primarySelectedDancer.markerShape ?? "circle"}
      primaryFacingDeg={normalizeDancerFacingDeg(
        effectiveFacingDeg(primarySelectedDancer)
      )}
      shapePreviewActive={Boolean(
        shapePreviewById && shapePreviewById.size > 0
      )}
      shapePreviewPresetId={shapePreviewMeta?.presetId ?? null}
      shapePreviewMovementCostPct={
        shapePreviewMeta?.movementCostPct ?? 0
      }
      depthPreviewActive={Boolean(
        depthPreviewById && depthPreviewById.size > 0
      )}
      rotationPreviewActive={Boolean(
        rotationPreviewById && rotationPreviewById.size > 0
      )}
      rotationPreviewDir={rotationPreviewDir}
      tidyPreviewActive={Boolean(tidyPreviewById && tidyPreviewById.size > 0)}
      tidyPreviewActionId={tidyPreviewActionId}
      depthSwapInspect={depthSwapInspect}
      onBeginShapePreview={beginShapePreview}
      onBeginLayoutPresetPreview={beginLayoutPresetPreview}
      onBeginDepthPreview={beginDepthPreview}
      rankPickSlot={rankPickSlot}
      rankPickA={rankPickA}
      rankPickB={rankPickB}
      onRankPickSlot={setRankPickSlot}
      onToggleRankPick={toggleRankPick}
      onBeginRotationPreview={beginRotationPreview}
      onBeginTidyPreview={beginTidyPreview}
      onCancelShapePreview={cancelShapePreview}
      onApplyShapePreview={applyShapePreview}
      onDepthGuidesVisibleChange={handleDepthGuidesVisibleChange}
      prevCueCompareAvailable={prevCueCompareAvailable}
      prevCueCompareOn={prevCueOverlayOn}
      prevCueCompareSummary={prevCueCompareSummary}
      onTogglePrevCueCompare={
        prevCueCompareAvailable
          ? () => {
              if (prevCueCompareOn || prevCueMotionViewOn) {
                setPrevCueCompareOn(false);
                setPrevCueMotionViewOn(false);
              } else {
                setPrevCueCompareOn(true);
              }
            }
          : undefined
      }
      prevCueMotionViewOn={prevCueMotionViewOn}
      prevCueFromOrdinal={prevCueFromOrdinal}
      prevCueToOrdinal={editCueOrdinal}
      prevCueDancers={prevCueDancers}
      travelMatchOptions={travelMatchOptions}
      onTogglePrevCueMotionView={
        prevCueCompareAvailable
          ? () => {
              if (prevCueMotionViewOn) {
                setPrevCueMotionViewOn(false);
              } else {
                setPrevCueCompareOn(true);
                setPrevCueMotionViewOn(true);
              }
            }
          : undefined
      }
    />
  ) : null;

  const stageBoardLayoutSlots = {
    /* screen レイヤー（床テキスト・大道具など） */
    screenOverlay: (
      <StageBoardScreenOverlay
        root={viewportTextOverlayRoot}
        open={screenOverlayOpen}
        screenFloorTexts={screenFloorTexts}
        markupShared={floorTextMarkupSharedProps}
        screenSetPieceElements={screenSetPieceElements}
        floorTextPlaceSession={floorTextPlaceSession ?? null}
        setPiecesEditable={Boolean(setPiecesEditable)}
        playbackOrPreview={playbackOrPreview}
        onFloorTextPlaceSessionChange={onFloorTextPlaceSessionChange}
        onFloorTextPlacePreviewPointerDown={
          handleFloorTextPlacePreviewPointerDown
        }
        floorMarkupTool={floorMarkupTool}
        floorTextDraftGhost={floorMarkupTool === "text" ? floorTextDraft : null}
        floorTextGhostPos={floorGhostPos}
      />
    ),
    /* プレビュー帯・ステージ枠・床下一括色ツール */
    mainColumn: (
      <StageBoardMainColumn
        previewBanner={
          <StageBoardPreviewFormationBanner
            show={Boolean(previewDancers && previewDancers.length > 0)}
          />
        }
        editModeHeader={null}
        stageFrame={
          <StageBoardStageFrame
            compactViewportChrome={compactViewportChrome}
            compactLandscapeViewport={compactLandscapeViewport}
            enablePinchViewport={enablePinchViewport}
            hasStageDims={hasStageDims}
            outerWmm={outerWmm}
            outerDmm={outerDmm}
            stageAspectRatio={stageAspectRatio}
            rotationDeg={rot}
            showResizeHandles={
              viewMode !== "view" &&
              stageInteractionsEnabled &&
              !playbackDancers &&
              !previewDancers
            }
            hoveredHandle={hoveredStageHandle}
            resizeDraftActive={resizeDraftActive}
            onResizePointerDown={onStageCornerResizeDown}
            onHandlePointerEnter={setHoveredStageHandle}
            onHandlePointerLeave={(h) =>
              setHoveredStageHandle((cur) => (cur === h ? null : cur))
            }
            exportColumn={stageBoardExportColumn}
          />
        }
        editDock={
          !stageEditDockHost && stageEditDock ? stageEditDock : null
        }
        bulkToolbar={
          canStageBulkTools ? (
            <StageBoardBulkToolbarSlot
              reserveMinHeight={reserveStageBulkToolbarHeight}
            >
              <StageBoardBulkColorToolbar
                open={
                  selectedDancerIds.length >= 1 && showStageDancerColorToolbar
                }
                selectedCount={selectedDancerIds.length}
                primarySelectedDancer={primarySelectedDancer}
                onSelectPaletteIndex={(i) =>
                  applyBulkColorToDancerIds(selectedDancerIds, i)
                }
              />
            </StageBoardBulkToolbarSlot>
          ) : null
        }
      />
    ),
    /* ステージ上の右クリックメニュー */
    stageContextMenu: (
      <>
        {stageContextMenu?.kind === "dancer" && contextMenuStyle ? (
          <div
            role="presentation"
            aria-hidden
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              background: "rgba(2, 6, 23, 0.58)",
            }}
            onClick={() => setStageContextMenu(null)}
          />
        ) : null}
        {stageContextMenu && contextMenuStyle ? (
          <StageBoardContextMenuLayer
            menu={stageContextMenu}
            style={contextMenuStyle}
            containerRef={stageContextMenuRef}
            onCloseMenu={() => setStageContextMenu(null)}
            dancerMenu={dancerContextMenuShared}
            dockQuickMenu={
              stageContextMenu.kind === "dancerDock" ||
              stageContextMenu.kind === "floor"
                ? {
                    showShape:
                      stageContextMenu.kind === "dancerDock" &&
                      (stageEditMode === "formation" ||
                        stageEditMode === "group") &&
                      selectedDancerIds.length >= 2,
                    showDisplay:
                      stageContextMenu.kind === "dancerDock" &&
                      selectedDancerIds.length >= 1,
                    showSort:
                      stageContextMenu.kind === "dancerDock" &&
                      (stageEditMode === "formation" ||
                        stageEditMode === "group") &&
                      selectedDancerIds.length >= 2,
                    onPick: handlePickDockQuickSection,
                    onDuplicate:
                      stageContextMenu.kind === "dancerDock"
                        ? (placement) =>
                            duplicateDancerIds(selectedDancerIds, placement)
                        : undefined,
                    onSwapPair:
                      stageContextMenu.kind === "dancerDock" &&
                      selectedDancerIds.length === 2
                        ? () => handleSwapSelectedPair()
                        : undefined,
                    onGatherToEdge:
                      stageContextMenu.kind === "dancerDock" &&
                      selectedDancerIds.length >= 1
                        ? (toward) =>
                            applySelectedArrange((dancers, ids) =>
                              gatherSelectedDancersToEdge(dancers, ids, toward)
                            )
                        : undefined,
                    onDelete:
                      stageContextMenu.kind === "dancerDock"
                        ? handleDeleteSelectedDancers
                        : undefined,
                    onCopyMembers:
                      stageContextMenu.kind === "dancerDock" &&
                      canWriteStage &&
                      selectedDancerIds.length >= 1
                        ? copySelectedMembers
                        : undefined,
                    onPasteToPreviousCue:
                      stageContextMenu.kind === "dancerDock" &&
                      canWriteStage &&
                      previousCue &&
                      clipboardSpots.length > 0
                        ? pasteMembersToPreviousCue
                        : undefined,
                    onPasteHere:
                      canWriteStage && clipboardSpots.length > 0
                        ? pasteMembersAtMenuPoint
                        : undefined,
                    clipboardLabel: dancerClipboardLabel(clipboardSpots),
                    onOpenLegacyMore:
                      stageContextMenu.kind === "dancerDock"
                        ? () => {
                            const m = stageContextMenu;
                            setStageContextMenu({
                              kind: "dancer",
                              clientX: m.clientX,
                              clientY: m.clientY,
                              dancerId: m.dancerId,
                            });
                          }
                        : undefined,
                    lightAddOptions:
                      viewMode !== "view" &&
                      !lightsLockedByPlayback &&
                      Boolean(onStageLightsChange)
                        ? STAGE_LIGHT_KINDS.map((kind) => ({
                            kind,
                            label: STAGE_LIGHT_KIND_LABELS[kind],
                          }))
                        : undefined,
                    onAddLight:
                      viewMode !== "view" &&
                      !lightsLockedByPlayback &&
                      Boolean(onStageLightsChange)
                        ? handleAddLightFromContextMenu
                        : undefined,
                    onAddBasicLights:
                      viewMode !== "view" &&
                      !lightsLockedByPlayback &&
                      Boolean(onStageLightsChange)
                        ? handleAddBasicLightsFromContextMenu
                        : undefined,
                    onApplyLightingPreset:
                      viewMode !== "view" &&
                      !lightsLockedByPlayback &&
                      Boolean(onStageLightsChange)
                        ? handleOpenLightingPresetPickerFromContextMenu
                        : undefined,
                    onApplyPreviousCueLights:
                      viewMode !== "view" &&
                      !lightsLockedByPlayback &&
                      Boolean(onStageLightsChange)
                        ? handleApplyPreviousCueLightsFromContextMenu
                        : undefined,
                    onAddPreviousLight:
                      viewMode !== "view" &&
                      !lightsLockedByPlayback &&
                      Boolean(onStageLightsChange) &&
                      Boolean(previousLightAddHint)
                        ? handleAddPreviousLightFromContextMenu
                        : undefined,
                    previousLightHint: previousLightAddHint,
                    defaultLightOpen: stageContextMenu.kind === "floor",
                    stageLightsVisibleOnStage,
                    onToggleStageLightsVisible:
                      viewMode !== "view" &&
                      Boolean(onStageLightsChange) &&
                      (project.stageLights?.length ?? 0) > 0
                        ? () => {
                            toggleStageLightsVisibleOnStage();
                          }
                        : undefined,
                  }
                : undefined
            }
            onOpenDancerPathEditor={onOpenDancerPathEditor}
            viewMode={viewMode}
            setPiecesEditable={setPiecesEditable}
            playbackDancers={playbackDancers}
            previewDancers={previewDancers}
            removeFloorMarkupById={removeFloorMarkupById}
            writeFormationSetPieces={writeFormation?.setPieces}
            updateActiveFormation={updateActiveFormation}
            removeSetPieceById={removeSetPieceById}
          />
        ) : null}
        <LightingPresetPickModal
          open={lightingPresetPickerOpen}
          title="プリセットから選ぶ"
          subtitle="クリックしたプリセットで、いまのキューの照明を置き換えます"
          presets={lightingPresetPickerList}
          onClose={() => {
            setLightingPresetPickerOpen(false);
            setLightingPresetPickerList([]);
          }}
          onPick={handlePickLightingPresetFromContextMenu}
        />
        {dancerSelectionSheetOpen && primarySelectedDancer ? (
          <StageDancerContextMenuSheet
            open
            onClose={() => setDancerSelectionSheetOpen(false)}
            anchorDancerId={primarySelectedDancer.id}
            {...dancerContextMenuShared}
            onOpenPathEditor={
              onOpenDancerPathEditor
                ? () => {
                    setDancerSelectionSheetOpen(false);
                    onOpenDancerPathEditor();
                  }
                : undefined
            }
          />
        ) : null}
      </>
    ),
  } satisfies StageBoardLayoutSlots;

  const handleFloorTextInlineRequestClose = useCallback(() => {
    setFloorTextInlineRect(null);
    setFloorTextEditId(null);
    setFloorMarkupTool(null);
  }, [setFloorMarkupTool]);

  const stageBoardOverlaysProps = useMemo(
    (): StageBoardBodyOverlaysProps => ({
      floorTextInlineRect,
      floorTextEditId,
      floorTextDraft,
      setFloorTextDraft,
      floorTextInlineMarkupScale,
      updateActiveFormation,
      floorTextEditIsGlobal: floorTextEditId != null
        ? (globalFloorMarkup ?? []).some((x) => x.id === floorTextEditId)
        : floorTextDraft.scope === "global",
      onUpdateGlobalMarkup: onUpdateGlobalFloorMarkup,
      onFloorTextInlineRequestClose: handleFloorTextInlineRequestClose,
      showTrashDrop,
      trashHot,
      trashDockViewportRef,
      trashDropEdge,
      onTrashTapDelete:
        selectedDancerIds.length >= 1 ? handleDeleteSelectedDancers : undefined,
      dancerQuickEditId,
      quickEditDancerForDialog,
      viewMode,
      onCloseQuickEdit: () => setDancerQuickEditId(null),
      onApplyQuickEdit: applyDancerQuickEdit,
      skillOptionCount: Math.max(
        writeFormation?.dancers.length ?? 0,
        countProjectRosterMembers(project.crews),
        1
      ),
    }),
    [
      applyDancerQuickEdit,
      dancerQuickEditId,
      floorTextDraft,
      floorTextEditId,
      floorTextInlineMarkupScale,
      floorTextInlineRect,
      globalFloorMarkup,
      handleDeleteSelectedDancers,
      handleFloorTextInlineRequestClose,
      onUpdateGlobalFloorMarkup,
      project.crews,
      quickEditDancerForDialog,
      selectedDancerIds,
      writeFormation?.dancers.length,
      setDancerQuickEditId,
      setFloorTextDraft,
      setFloorMarkupTool,
      showTrashDrop,
      trashDockViewportRef,
      trashDropEdge,
      trashHot,
      updateActiveFormation,
      viewMode,
    ],
  );

  return (
    <StageBoardShell
      main={<StageBoardLayout {...stageBoardLayoutSlots} />}
      overlays={
        <>
          {stageEditDockHost && stageEditDock
            ? createPortal(stageEditDock, stageEditDockHost)
            : null}
          <StageBoardBodyOverlays {...stageBoardOverlaysProps} />
          <ExportToast
            toast={shapePreviewToast}
            onDismiss={dismissShapePreviewToast}
          />
          {sizeApplyPending ? (
            <StageSizeApplyScopeDialog
              kind={sizeApplyPending.kind}
              onChoose={commitSizeApplyPending}
              onCancel={cancelSizeApplyPending}
            />
          ) : null}
          {memberDeletePending ? (
            <MemberDeleteScopeDialog
              memberLabel={memberDeletePending.label}
              count={memberDeletePending.dancerIds.length}
              onCancel={() => setMemberDeletePending(null)}
              onChoose={(scope) => {
                const pending = memberDeletePending;
                const removeSet = new Set(pending.dancerIds);
                setProject((p) =>
                  removeMembersFromStage(p, {
                    formationId: pending.formationId,
                    cueId: editCueId,
                    dancerIds: pending.dancerIds,
                    scope,
                  }),
                );
                setSelectedDancerIds((ids) =>
                  removeDancersFromSelection(ids, removeSet),
                );
                setDancerQuickEditId((id) =>
                  id != null && removeSet.has(id) ? null : id,
                );
                setStageContextMenu(null);
                setMemberDeletePending(null);
              }}
            />
          ) : null}
        </>
      }
    />
  );
}

StageBoardBody.displayName = "StageBoard";
