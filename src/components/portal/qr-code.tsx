import QRCode from "qrcode";

/**
 * A real, scannable QR code rendered as inline SVG.
 *
 * Server-rendered: the SVG is built during the request, so no QR library ships
 * to the browser and the markup is cacheable with the page. Dark modules on a
 * white plate in both themes — a QR needs that contrast to be readable by a
 * phone camera, so it does not follow the surface colour.
 */
export async function QrCode({
  value,
  size = 112,
  label,
  className,
}: {
  value: string;
  size?: number;
  label: string;
  className?: string;
}) {
  const svg = await QRCode.toString(value, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#0f2740ff", light: "#ffffff00" },
  });

  return (
    <div
      role="img"
      aria-label={label}
      title={label}
      className={className}
      style={{ width: size, height: size }}
      // QRCode.toString returns a self-contained <svg> element; `value` is a URL
      // from our own settings, never user-authored markup.
      dangerouslySetInnerHTML={{
        __html: svg.replace("<svg", '<svg width="100%" height="100%"'),
      }}
    />
  );
}
