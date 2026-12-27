"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Monitor, Palette } from "lucide-react";
import { THEMES, useTheme } from "./ThemeProvider";

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const current = THEMES.find((t) => t.id === theme) ?? THEMES[0];
  const colorThemes = THEMES.filter((t) => t.id !== "system");
  const systemTheme = THEMES.find((t) => t.id === "system");

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      {/* ปุ่ม Trigger เม็ดเดียวบน Header (ล็อกขนาดไม่ให้มือถือขยายบวม) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="เปลี่ยนธีมสี"
        className="!min-h-0 !min-w-0 h-8 w-8 sm:w-auto sm:px-2.5 rounded-full bg-surface border border-line hover:border-line-strong text-xs font-medium text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-95"
      >
        <span
          className="h-4 w-4 rounded-full border border-line-strong shadow-xs flex items-center justify-center shrink-0"
          style={{ background: current.bgPreview }}
        >
          {current.id !== "system" && (
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: current.swatch }}
            />
          )}
        </span>
        <span className="hidden sm:inline text-ink-secondary">{current.label}</span>
      </button>

      {/* การ์ด Popover เลือกธีม */}
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2.5 w-[248px] rounded-[20px] bg-surface/95 backdrop-blur-xl border border-line shadow-[0_16px_40px_-12px_rgba(0,0,0,0.22)] p-3 z-50 curio-fade-slide space-y-2.5"
        >
          <div className="flex items-center justify-between px-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-secondary">
              <Palette className="w-3.5 h-3.5 text-accent" />
              Appearance
            </span>
            <span className="text-[11px] font-medium text-accent-ink">
              {current.label}
            </span>
          </div>

          {/* 4 ธีมหลักแบบการ์ด 2x2 เห็นสีจริงก่อนกด */}
          <div className="grid grid-cols-2 gap-2">
            {colorThemes.map((item) => {
              const active = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    setTheme(item.id);
                    setOpen(false);
                  }}
                  className={`!min-h-0 !min-w-0 relative rounded-2xl border p-2.5 text-left transition cursor-pointer flex flex-col gap-2 ${
                    active
                      ? "border-accent bg-accent-soft/60 ring-1 ring-accent/30"
                      : "border-line bg-paper/60 hover:border-line-strong hover:bg-surface-muted/60"
                  }`}
                >
                  {/* แถบพรีวิวคู่สี */}
                  <div
                    className="h-8 w-full rounded-xl border border-black/10 p-1.5 flex items-center justify-between"
                    style={{ background: item.bgPreview }}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full shadow-xs"
                      style={{ backgroundColor: item.swatch }}
                    />
                    {active && (
                      <span className="h-4 w-4 rounded-full bg-ink text-surface flex items-center justify-center">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>

                  <div className="px-0.5">
                    <div className="text-[12px] font-semibold text-ink leading-tight">
                      {item.label}
                    </div>
                    <div className="text-[10px] text-ink-secondary truncate mt-0.5">
                      {item.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* แถว System (ตามเครื่อง) */}
          {systemTheme && (
            <button
              type="button"
              role="menuitemradio"
              aria-checked={theme === "system"}
              onClick={() => {
                setTheme("system");
                setOpen(false);
              }}
              className={`!min-h-0 !min-w-0 w-full rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs font-medium transition cursor-pointer ${
                theme === "system"
                  ? "border-accent bg-accent-soft/60 text-ink"
                  : "border-line bg-paper/50 text-ink-secondary hover:text-ink hover:border-line-strong"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Monitor className="w-3.5 h-3.5 text-accent" />
                <span>{systemTheme.label}</span>
              </span>
              {theme === "system" && <Check className="w-3.5 h-3.5 text-accent-ink" />}
            </button>
          )}
        </div>
      )}
    </div>
  );
}