"use client";

import { useEffect, useRef } from "react";

interface EscapeEntry {
    id: number;
    handler: () => void;
}

const escapeStack: EscapeEntry[] = [];
let nextEntryId = 1;
let globalListenerAttached = false;

function handleGlobalKeyDown(e: KeyboardEvent) {
    if (e.key !== "Escape") return;
    if (e.isComposing || e.keyCode === 229) return;
    if (escapeStack.length === 0) return;

    const top = escapeStack[escapeStack.length - 1];
    e.stopPropagation();
    top.handler();
}

/**
 * Registers a modal/drawer close handler on a LIFO stack so pressing Escape
 * closes only the topmost active layer without closing underlying layers.
 */
export function useEscapeKey(enabled: boolean, onClose: () => void) {
    const handlerRef = useRef(onClose);
    handlerRef.current = onClose;

    useEffect(() => {
        if (!enabled) return;

        if (!globalListenerAttached) {
            window.addEventListener("keydown", handleGlobalKeyDown, true);
            globalListenerAttached = true;
        }

        const entry: EscapeEntry = {
            id: nextEntryId++,
            handler: () => handlerRef.current(),
        };
        escapeStack.push(entry);

        return () => {
            const idx = escapeStack.findIndex((item) => item.id === entry.id);
            if (idx !== -1) {
                escapeStack.splice(idx, 1);
            }
        };
    }, [enabled]);
}
