import { useEffect, useState } from "react";

const officialLogos = {
  'vng_logo.png': '/logos/vng_job_logo.png',
  'vietcombank_job_logo.png': '/logos/vietcombank_job_logo.png',
  'vietcombank.png': '/logos/vietcombank_job_logo.png',
  'fpt_job_logo.png': '/logos/fpt_job_logo.png',
  'fpt_software.png': '/logos/fpt_job_logo.png',
  'momo_logo.png': '/company-media/momo-logo.png',
  'shopee_logo.png': '/company-media/shopee-logo.png',
  'techcombank.png': '/company-media/techcombank-logo.svg',
  'tiki_logo.png': '/company-media/tiki-logo.png',
  'enouvo_logo.png': '/company-media/enouvo-logo.png',
  'misa_logo.png': '/company-media/misa-logo.svg',
  'viettel_logo.png': '/company-media/viettel-solutions-logo.jpg',
  'kms_logo.png': '/company-media/kms-logo.webp',
  'fpt_telecom.svg': '/company-media/fpt-telecom-logo.svg',
  'vnpay_logo.svg': '/company-media/vnpay-logo.svg',
};

/**
 * Tra cứu logo chính thức của các doanh nghiệp
 */
export function resolveCompanyLogo(companyName = "", logoFile = null) {
  if (logoFile && typeof logoFile === "string" && logoFile.trim() !== "") {
    const clean = logoFile.trim();
    if (clean.startsWith("/") || clean.startsWith("http")) return clean;
    if (officialLogos[clean.toLowerCase()]) return officialLogos[clean.toLowerCase()];
    // Map .png sang .svg nếu có
    const svgName = clean.replace(/\.(png|jpg|jpeg)$/i, ".svg");
    return `/logos/${svgName}`;
  }

  const name = (companyName || "").toLowerCase();
  if (name.includes("vietcombank") || name.includes("ngoại thương")) return "/logos/vietcombank_job_logo.png";
  if (name.includes("vng")) return "/logos/vng_job_logo.png";
  if (name.includes("fpt")) return "/logos/fpt_job_logo.png";
  if (name.includes("vnpay")) return "/company-media/vnpay-logo.svg";
  if (name.includes("momo")) return "/logos/momo_logo.svg";
  if (name.includes("shopee")) return "/logos/shopee_logo.svg";
  if (name.includes("techcombank")) return "/logos/techcombank.svg";
  if (name.includes("không gian mạng") || name.includes("cyber")) return "/logos/viettel_cyber.svg";
  if (name.includes("viettel")) return "/logos/viettel_logo.svg";
  if (name.includes("vinamilk")) return "/logos/vinamilk.svg";
  if (name.includes("tiki")) return "/logos/tiki_logo.svg";
  if (name.includes("kms")) return "/logos/kms_logo.svg";
  if (name.includes("enouvo")) return "/logos/enouvo_logo.svg";
  if (name.includes("mbbank") || name.includes("quân đội") || /\bmb\b/i.test(name)) return "/logos/mbbank_logo.svg";
  if (name.includes("misa")) return "/logos/misa_logo.svg";
  if (name.includes("masan") || name.includes("wincommerce") || name.includes("winmart")) return "/logos/masan_logo.svg";
  return null;
}

export function CompanyLogo({
  companyName = "",
  logo = null,
  className = "",
  size = null,
  style = {},
  fallbackText = null,
  showSubText = false,
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [logo, companyName]);
  const logoUrl = !failed ? resolveCompanyLogo(companyName, logo) : null;

  const words = (companyName || "TRUCHA")
    .split(/\s+/)
    .filter(Boolean)
    .filter((word) => !/^(công|ty|tnhh|cổ|phần|cp)$/i.test(word));
  const initials = fallbackText || words
    .slice(-2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  const subText = companyName?.split(" ")[0] || "TRUCHA";

  const sizeStyle = size
    ? { width: size, height: size, minWidth: size, minHeight: size }
    : {};

  if (logoUrl) {
    return (
      <span
        className={`company-logo-badge ${className}`}
        style={{ ...sizeStyle, ...style }}
      >
        <img
          src={logoUrl}
          alt={`Logo ${companyName}`}
          className="company-logo-img"
          onError={() => setFailed(true)}
          loading="lazy"
        />
      </span>
    );
  }

  return (
    <span
      className={`company-monogram ${className}`}
      style={{ ...sizeStyle, ...style }}
    >
      <span>{initials}</span>
      {showSubText && <small>{subText}</small>}
    </span>
  );
}
