"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useCurrency } from "./CurrencyProvider";
import { currencyForCountry } from "@/lib/currency";
import {
  currencyDisplayName,
  currencyFlagPath,
  sortDisplayCurrencies,
} from "@/lib/currency-display";
import styles from "./CurrencySelector.module.css";

export default function CurrencySelector({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const id = useId();
  const {
    currency,
    country,
    preference,
    availableCurrencies,
    isLoading,
    ratesAvailable,
    setCurrency,
  } = useCurrency();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuShift, setMenuShift] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef({ text: "", time: 0 });
  const detectedCurrency = currencyForCountry(country) ?? "INR";
  const automaticCurrency = availableCurrencies.includes(detectedCurrency)
    ? detectedCurrency
    : "INR";
  const codes = useMemo(
    () => sortDisplayCurrencies(availableCurrencies),
    [availableCurrencies],
  );
  const options = useMemo(
    () => [
      ...codes.map((code) => ({
        value: code,
        label: `${currencyDisplayName(code)} (${code})`,
      })),
      { value: "auto", label: `Automatic (${automaticCurrency})` },
    ],
    [codes, automaticCurrency],
  );
  const selectedValue =
    preference && codes.includes(preference) ? preference : "auto";
  const safeActiveIndex = Math.min(activeIndex, options.length - 1);

  function showMenu() {
    setActiveIndex(
      Math.max(
        0,
        options.findIndex((option) => option.value === selectedValue),
      ),
    );
    searchRef.current = { text: "", time: 0 };
    setOpen(true);
  }

  function choose(value: string) {
    setCurrency(value === "auto" ? null : value);
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: Event) => {
      if (
        event.target instanceof window.Node &&
        !rootRef.current?.contains(event.target)
      )
        setOpen(false);
    };
    // Keep the inline popup inside the native cart dialog's top layer. Clamp its
    // position so a compact selector near a small screen's edge stays visible.
    const position = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect || !compact) return;
      const width = Math.min(288, window.innerWidth - 24);
      const shift = Math.max(
        12 - (rect.right - width),
        Math.min(0, window.innerWidth - 12 - rect.right),
      );
      setMenuShift(shift);
    };
    position();
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    window.addEventListener("resize", position);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      window.removeEventListener("resize", position);
    };
  }, [open, compact]);

  useEffect(() => {
    if (!open || options[safeActiveIndex]?.value === "auto") return;
    const scroll = scrollRef.current;
    const option = scroll?.children[safeActiveIndex] as HTMLElement | undefined;
    if (!scroll || !option) return;
    if (option.offsetTop < scroll.scrollTop)
      scroll.scrollTop = option.offsetTop;
    else if (
      option.offsetTop + option.offsetHeight >
      scroll.scrollTop + scroll.clientHeight
    ) {
      scroll.scrollTop =
        option.offsetTop + option.offsetHeight - scroll.clientHeight;
    }
  }, [open, safeActiveIndex, options]);

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (event.key === "Tab") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) showMenu();
      else
        setActiveIndex(
          (index) =>
            (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) %
            options.length,
        );
      return;
    }
    if (open && (event.key === "Home" || event.key === "End")) {
      event.preventDefault();
      setActiveIndex(event.key === "Home" ? 0 : options.length - 1);
      return;
    }
    if (open && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      choose(options[safeActiveIndex].value);
      return;
    }
    if (
      event.key.length === 1 &&
      /[a-z]/i.test(event.key) &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey
    ) {
      event.preventDefault();
      const now = Date.now();
      const previous =
        now - searchRef.current.time < 700 ? searchRef.current.text : "";
      const query = `${previous}${event.key.toLowerCase()}`;
      searchRef.current = { text: query, time: now };
      const match = options.findIndex(
        (option) =>
          option.value.toLowerCase().startsWith(query) ||
          option.label.toLowerCase().startsWith(query),
      );
      if (match !== -1) {
        setActiveIndex(match);
        setOpen(true);
      }
    }
  }

  function renderOption(
    option: { value: string; label: string },
    index: number,
  ) {
    const automatic = option.value === "auto";
    const flag = automatic ? null : currencyFlagPath(option.value);
    return (
      <div
        key={option.value}
        id={`${id}-option-${index}`}
        role="option"
        aria-selected={selectedValue === option.value}
        data-currency={option.value}
        data-active={safeActiveIndex === index}
        className={`${styles.option} ${automatic ? styles.automatic : ""}`}
        title={option.label}
        onPointerMove={() => setActiveIndex(index)}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => choose(option.value)}
      >
        {flag ? (
          // Local SVG assets render flags consistently on Windows as well as mobile.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={flag}
            width={30}
            height={20}
            alt=""
            className={styles.flag}
            draggable={false}
            loading="lazy"
          />
        ) : (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className={styles.globe}
          >
            <circle
              cx="12"
              cy="12"
              r="9"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <ellipse
              cx="12"
              cy="12"
              rx="4"
              ry="9"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path d="M3 12h18" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        )}
        <span className={styles.optionLabel}>{option.label}</span>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={`${styles.root} ${compact ? styles.compact : styles.full} ${className}`}
      data-open={open}
    >
      {!compact && (
        <label htmlFor={`${id}-trigger`} className={styles.label}>
          Currency
        </label>
      )}
      <button
        ref={triggerRef}
        id={`${id}-trigger`}
        type="button"
        role="combobox"
        aria-label={`Currency: ${currency}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-listbox` : undefined}
        aria-activedescendant={
          open ? `${id}-option-${safeActiveIndex}` : undefined
        }
        aria-busy={isLoading}
        className={styles.trigger}
        onClick={() => (open ? setOpen(false) : showMenu())}
        onKeyDown={onKeyDown}
        title={
          !isLoading && !ratesAvailable
            ? "Exchange rates are unavailable. Prices are shown in INR."
            : "Choose your display currency"
        }
      >
        <span>{currency}</span>
        <svg
          viewBox="0 0 12 12"
          aria-hidden="true"
          className={styles.chevron}
          data-open={open}
        >
          <path d="m1 4 5 5 5-5Z" fill="currentColor" />
        </svg>
      </button>
      {open && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          aria-label="Display currency"
          className={styles.menu}
          style={
            compact ? { transform: `translateX(${menuShift}px)` } : undefined
          }
        >
          <div ref={scrollRef} className={styles.options}>
            {options.slice(0, -1).map(renderOption)}
          </div>
          {renderOption(options[options.length - 1], options.length - 1)}
        </div>
      )}
      {!compact && !isLoading && !ratesAvailable && (
        <p role="status" className={styles.status}>
          Exchange rates are unavailable. Showing INR.
        </p>
      )}
    </div>
  );
}
