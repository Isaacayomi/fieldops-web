"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";

export interface DropdownOption {
  value: string;
  label: string;
  badge?: string | number;
}

export interface AppDropdownProps {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  id?: string;
  prefix?: React.ReactNode;
  style?: React.CSSProperties;
  minWidth?: number | string;
  disabled?: boolean;
  placeholder?: string;
}

export function AppDropdown({
  value,
  options,
  onChange,
  ariaLabel,
  id,
  prefix,
  style,
  minWidth = 140,
  disabled = false,
  placeholder,
}: AppDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLUListElement>(null);

  const selectedOption =
    options.find((opt) => opt.value === value) ||
    (placeholder ? undefined : options[0]);

  // Outside click to close
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!isOpen) {
        if (
          e.key === "ArrowDown" ||
          e.key === "ArrowUp" ||
          e.key === "Enter" ||
          e.key === " "
        ) {
          e.preventDefault();
          setIsOpen(true);
          const idx = options.findIndex((opt) => opt.value === value);
          setHighlightedIndex(idx >= 0 ? idx : 0);
        }
        return;
      }

      switch (e.key) {
        case "Escape":
          e.preventDefault();
          setIsOpen(false);
          break;
        case "ArrowDown":
          e.preventDefault();
          setHighlightedIndex((prev) => (prev + 1) % options.length);
          break;
        case "ArrowUp":
          e.preventDefault();
          setHighlightedIndex(
            (prev) => (prev - 1 + options.length) % options.length,
          );
          break;
        case "Enter":
        case " ":
          e.preventDefault();
          if (highlightedIndex >= 0 && highlightedIndex < options.length) {
            const opt = options[highlightedIndex];
            if (opt) {
              onChange(opt.value);
            }
          }
          setIsOpen(false);
          break;
        case "Tab":
          setIsOpen(false);
          break;
      }
    },
    [isOpen, options, value, highlightedIndex, onChange],
  );

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        display: "inline-block",
        minWidth: typeof minWidth === "number" ? `${minWidth}px` : minWidth,
        ...style,
      }}
      onKeyDown={handleKeyDown}
    >
      <button
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setIsOpen((prev) => !prev);
          if (!isOpen) {
            const idx = options.findIndex((opt) => opt.value === value);
            setHighlightedIndex(idx >= 0 ? idx : 0);
          }
        }}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          padding: "7px 10px",
          minHeight: "36px",
          backgroundColor: disabled ? "#f1f5f9" : "#ffffff",
          border: `1px solid ${isOpen ? "#1d4ed8" : "#cbd5e1"}`,
          borderRadius: "var(--radius-md, 6px)",
          fontSize: "13px",
          fontWeight: 500,
          color: selectedOption ? "#0f172a" : "#64748b",
          cursor: disabled ? "not-allowed" : "pointer",
          opacity: disabled ? 0.8 : 1,
          textAlign: "left",
          outline: "none",
          boxShadow: isOpen ? "0 0 0 2px #bfdbfe" : "none",
          transition: "border-color 0.12s ease, box-shadow 0.12s ease",
        }}
        onMouseEnter={(e) => {
          if (!isOpen && !disabled) e.currentTarget.style.backgroundColor = "#f8fafc";
        }}
        onMouseLeave={(e) => {
          if (!isOpen && !disabled) e.currentTarget.style.backgroundColor = "#ffffff";
        }}
      >
        <span
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {prefix && <span style={{ display: "inline-flex" }}>{prefix}</span>}
          <span>{selectedOption?.label || placeholder || value}</span>
        </span>

        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#64748b"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            transform: isOpen ? "rotate(180deg)" : "none",
            transition: "transform 0.15s ease",
            flexShrink: 0,
          }}
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen && !disabled && (
        <ul
          ref={listboxRef}
          role="listbox"
          className="scrollbar-none"
          aria-label={ariaLabel}
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            minWidth: "100%",
            maxHeight: "260px",
            overflowY: "auto",
            backgroundColor: "#ffffff",
            borderRadius: "var(--radius-md, 8px)",
            border: "1px solid #cbd5e1",
            boxShadow:
              "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
            zIndex: 120,
            padding: "4px",
            margin: 0,
            listStyle: "none",
          }}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isHighlighted = highlightedIndex === index;

            return (
              <li
                key={option.value}
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                onMouseEnter={() => setHighlightedIndex(index)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "7px 10px",
                  borderRadius: "4px",
                  fontSize: "13px",
                  fontWeight: isSelected ? 600 : 500,
                  color: isSelected ? "#1d4ed8" : "#0f172a",
                  backgroundColor: isSelected
                    ? "#eff6ff"
                    : isHighlighted
                      ? "#f1f5f9"
                      : "transparent",
                  cursor: "pointer",
                  userSelect: "none",
                }}
              >
                <span>{option.label}</span>
                {isSelected && (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#1d4ed8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
