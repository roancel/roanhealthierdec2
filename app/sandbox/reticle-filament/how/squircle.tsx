"use client";

import { getSvgPath } from "figma-squircle";
import { useLayoutEffect, useRef, type ComponentPropsWithoutRef } from "react";

type SquircleProps = ComponentPropsWithoutRef<"div"> & {
  as?: "div" | "figure" | "article";
  elementRef?: (node: HTMLElement | null) => void;
  cornerRadius?: number;
  cornerSmoothing?: number;
  /** Optional 1px inner outline that follows the same smoothed path. */
  stroke?: string;
};

export function Squircle({
  as: Tag = "div",
  elementRef,
  cornerRadius: radiusOverride,
  cornerSmoothing = 0.6,
  stroke,
  children,
  style,
  ...props
}: SquircleProps) {
  // 28 unless told otherwise (D3 shared one radius across its cards).
  const cornerRadius = radiusOverride ?? 28;
  const element = useRef<HTMLElement>(null);
  const outline = useRef<SVGPathElement>(null);

  useLayoutEffect(() => {
    const node = element.current;
    if (!node) return;

    function updateShape(width: number, height: number) {
      if (!node || width <= 0 || height <= 0) return;
      const path = getSvgPath({
        width,
        height,
        cornerRadius,
        cornerSmoothing,
        preserveSmoothing: true,
      });
      node.style.clipPath = `path('${path}')`;
      // The generated path owns the corners; a circular radius would clip it again.
      node.style.borderRadius = "0px";
      outline.current?.setAttribute("d", path);
    }

    // Layout dimensions exclude the surface's animated transform.
    updateShape(node.offsetWidth, node.offsetHeight);
    const observer = new ResizeObserver(([entry]) => {
      const box = entry.borderBoxSize[0];
      updateShape(
        box?.inlineSize ?? entry.contentRect.width,
        box?.blockSize ?? entry.contentRect.height,
      );
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [cornerRadius, cornerSmoothing, stroke]);

  return (
    <Tag
      {...props}
      ref={(node) => {
        element.current = node;
        elementRef?.(node);
      }}
      style={{ ...style, borderRadius: cornerRadius }}
      data-squircle="figma"
      data-corner-radius={cornerRadius}
      data-corner-smoothing={cornerSmoothing}
    >
      {children}
      {stroke && (
        <svg
          aria-hidden="true"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 1 }}
        >
          {/* Clipping removes the outer half, leaving a 1px inner stroke. */}
          <path ref={outline} fill="none" stroke={stroke} strokeWidth={2} />
        </svg>
      )}
    </Tag>
  );
}
