"use client";

import React from "react";
import { THEMES, useTheme } from "./ThemeProvider";

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label="เลือกธีมสี"
      className="inline-flex items-center gap-1.5 rounded-full border p-1"
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--border)",
      }}
    >
      {THEMES.map((item) => {
        const active = theme === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setTheme(item.id)}
            title={`ธีม ${item.label}`}
            className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all cursor-pointer"
            style={{
              backgroundColor: active ? "var(--accent-soft)" : "transparent",
              color: active ? "var(--text)" : "var(--text-muted)",
              outline: active ? "1.5px solid var(--accent)" : "none",
            }}
          >
            <span
              className="h-3 w-3 rounded-full border"
              style={{
                backgroundColor: item.swatch,
                borderColor: "var(--border)",
              }}
            />
            <span className="hidden sm:inline">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}