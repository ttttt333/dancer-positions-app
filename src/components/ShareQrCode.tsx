import { useMemo } from "react";
import { encodeQrMatrix } from "../lib/qrCode";

/**
 * 共有リンクの QR コード表示。
 * レッスン現場で生徒がスマホのカメラで読み取れるよう、白地に大きく出す。
 * 生成は端末内のみ（編集用トークンを外部サービスへ渡さない）。
 * URL が長すぎて生成できない場合は何も表示しない。
 */
export function ShareQrCode({ url, label }: { url: string; label: string }) {
  const qr = useMemo(() => (url ? encodeQrMatrix(url) : null), [url]);
  if (!qr) return null;

  const quiet = 2;
  const viewSize = qr.size + quiet * 2;
  let path = "";
  for (let row = 0; row < qr.size; row++) {
    for (let col = 0; col < qr.size; col++) {
      if (qr.modules[row][col]) {
        path += `M${col + quiet} ${row + quiet}h1v1h-1z`;
      }
    }
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
        padding: "14px 12px 12px",
        borderRadius: 14,
        background: "#ffffff",
      }}
    >
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${viewSize} ${viewSize}`}
        style={{
          width: "min(220px, 68vw)",
          height: "auto",
          display: "block",
          shapeRendering: "crispEdges",
        }}
      >
        <rect width={viewSize} height={viewSize} fill="#ffffff" />
        <path d={path} fill="#111111" />
      </svg>
      <p
        style={{
          margin: 0,
          fontSize: 12,
          lineHeight: 1.5,
          color: "#44403c",
          textAlign: "center",
        }}
      >
        {label}
      </p>
    </div>
  );
}
