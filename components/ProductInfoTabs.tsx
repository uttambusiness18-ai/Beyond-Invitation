"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import styles from "./ProductInfoTabs.module.css";

type ProductInfoTab = {
  id: string;
  label: string;
  content: ReactNode;
};

export default function ProductInfoTabs({ tabs }: { tabs: readonly ProductInfoTab[] }) {
  const instanceId = useId();
  const [selectedId, setSelectedId] = useState(tabs[0]?.id);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  // A different product may not offer the previously selected section.
  const activeId = tabs.some((tab) => tab.id === selectedId) ? selectedId : tabs[0]?.id;

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number;
    switch (event.key) {
      case "ArrowRight": nextIndex = (index + 1) % tabs.length; break;
      case "ArrowLeft": nextIndex = (index - 1 + tabs.length) % tabs.length; break;
      case "Home": nextIndex = 0; break;
      case "End": nextIndex = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setSelectedId(tabs[nextIndex].id);
    const button = buttons.current[nextIndex];
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  if (!tabs.length) return null;

  return (
    <section data-product-info-tabs data-no-text-motion aria-label="Product information" className={styles.section}>
      <div className={styles.scroller}>
        <div role="tablist" aria-label="Product information" aria-orientation="horizontal" className={styles.tabList}>
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              ref={(node) => { buttons.current[index] = node; }}
              type="button"
              role="tab"
              id={`${instanceId}-tab-${tab.id}`}
              aria-controls={`${instanceId}-panel-${tab.id}`}
              aria-selected={activeId === tab.id}
              tabIndex={activeId === tab.id ? 0 : -1}
              onClick={() => setSelectedId(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={styles.tab}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${instanceId}-panel-${tab.id}`}
          aria-labelledby={`${instanceId}-tab-${tab.id}`}
          hidden={activeId !== tab.id}
          tabIndex={0}
          className={styles.panel}
        >
          {tab.content}
        </div>
      ))}
    </section>
  );
}
