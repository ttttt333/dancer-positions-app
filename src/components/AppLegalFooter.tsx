import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { TOKUSHOHO_PATH } from "../lib/commercialDisclosure";
import { LEGAL_PATHS } from "../lib/legalDocs";

type Props = {
  style?: CSSProperties;
};

const linkStyle: CSSProperties = {
  color: "#64748b",
  textDecoration: "underline",
  textUnderlineOffset: 3,
  display: "inline-flex",
  alignItems: "center",
  minHeight: 44,
  padding: "0 4px",
};

/** フッター用：利用規約・プライバシーポリシー・特定商取引法表記へのリンク */
export function AppLegalFooter({ style }: Props) {
  const { t } = useI18n();
  return (
    <nav
      aria-label={t("legal.navAria")}
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "4px 14px",
        fontSize: 12,
        ...style,
      }}
    >
      <Link to={LEGAL_PATHS.terms} style={linkStyle}>
        {t("legal.terms.link")}
      </Link>
      <Link to={LEGAL_PATHS.privacy} style={linkStyle}>
        {t("legal.privacy.link")}
      </Link>
      <Link to={TOKUSHOHO_PATH} style={linkStyle}>
        {t("legal.tokushoho.link")}
      </Link>
    </nav>
  );
}
