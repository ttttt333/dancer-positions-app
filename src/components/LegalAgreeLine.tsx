import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { LEGAL_PATHS } from "../lib/legalDocs";
import { shell } from "../theme/choreoShell";

const linkStyle: CSSProperties = {
  color: shell.text,
  textDecoration: "underline",
  textUnderlineOffset: 3,
  display: "inline-flex",
  alignItems: "center",
  minHeight: 44,
  padding: "0 2px",
};

/** 登録・ログイン・課金画面で規約／ポリシーへ辿れる同意文（スマホで押しやすい高さ） */
export function LegalAgreeLine({ style }: { style?: CSSProperties }) {
  const { t } = useI18n();
  return (
    <p
      style={{
        margin: "14px 0 0",
        fontSize: 12,
        lineHeight: 1.5,
        textAlign: "center",
        color: shell.textMuted,
        ...style,
      }}
    >
      {t("legal.agreePrefix")}
      <Link to={LEGAL_PATHS.terms} style={linkStyle}>
        {t("legal.terms.link")}
      </Link>
      {t("legal.agreeAnd")}
      <Link to={LEGAL_PATHS.privacy} style={linkStyle}>
        {t("legal.privacy.link")}
      </Link>
      {t("legal.agreeSuffix")}
    </p>
  );
}
