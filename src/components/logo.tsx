type DaBiTechLogoProps = {
  className?: string;
  width?: number;
  variant?: "navy" | "light";
  /** Dentro de um link que já tem nome (aria-label): o SVG sai da árvore de acessibilidade. */
  decorative?: boolean;
};

export function DaBiTechLogo({ className, width = 140, variant = "light", decorative = false }: DaBiTechLogoProps) {
  const techFill = variant === "light" ? "#eef3fa" : "#0a0b0d";

  return (
    <svg
      className={className}
      width={width}
      // Altura proporcional ao viewBox (320 × 130): `height="auto"` não é válido em SVG.
      height={Math.round((width * 130) / 320)}
      viewBox="0 0 320 130"
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "DaBi Tech Digital Solutions" })}
    >
      <text x="0" y="82" fontSize={66} style={{ fontFamily: "var(--font-fredoka)" }}>
        <tspan fontWeight={600} fill="#2B5CE6">
          dabi
        </tspan>
        <tspan fontWeight={500} fontSize={40} dx={4} fill={techFill}>
          tech
        </tspan>
      </text>
      <text
        x={2}
        y={114}
        style={{ fontFamily: "var(--font-poppins)" }}
        fontSize={15}
        letterSpacing={3}
        fill="#00B6E6"
      >
        DIGITAL SOLUTIONS
      </text>
    </svg>
  );
}
