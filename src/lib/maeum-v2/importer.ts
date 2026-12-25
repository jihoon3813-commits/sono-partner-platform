import crypto from "crypto";
import { compact, sensitive } from "./dialogue";
import { KnowledgeRow, MAEUM_CATEGORIES, MAEUM_PRODUCT } from "./types";

const FORBIDDEN_IDS = new Set([
    "unknown",
    "privacyBlock",
    "handoff",
    "welcome",
    "clarify",
    "balance",
    "__proto__",
    "constructor",
    "prototype",
]);

export interface ParsedBatchRow {
    id: string;
    category: string;
    title: string;
    keywords: string;
    answer: string;
    source: string;
    priority: number;
    version: number;
    active: false;
    status: "draft";
    product: "maeum5";
}

export interface BatchParseResult {
    rows: ParsedBatchRow[];
    duplicates: number;
    conflicts: number;
    errors: Array<number | string>;
    total: number;
}

export function parseFaqBatch(
    text: string,
    existing: Array<{ id: string; title: string; answer: string }> = []
): BatchParseResult {
    const result: BatchParseResult = {
        rows: [],
        duplicates: 0,
        conflicts: 0,
        errors: [],
        total: 0,
    };

    try {
        if (typeof text !== "string" || !text.trim() || text.length > 300_000) {
            throw new Error("invalid_payload");
        }
        const raw = text.trim();
        const values = /^[\[{]/.test(raw)
            ? JSON.parse(raw)
            : raw.split(/\r?\n+/).map((line) => {
                  const pair = line.split("|").map((s) => s.trim());
                  if (pair.length !== 2) return null;
                  return {
                      id: `faq_${crypto.randomUUID().slice(0, 12)}`,
                      title: pair[0],
                      answer: pair[1],
                      source: "일괄 등록 · 검수 필요",
                      keywords: pair[0],
                      category: "가입·상담",
                      priority: 50,
                      product: MAEUM_PRODUCT,
                  };
              });

        if (!Array.isArray(values) || !values.length || values.length > 150) {
            throw new Error("invalid_count");
        }

        result.total = values.length;
        const byId = new Map<string, { id: string; title: string; answer: string }>();
        const byTitle = new Map<string, { id: string; title: string; answer: string }>();
        const register = (x: { id: string; title: string; answer: string }) => {
            byId.set(x.id, x);
            byTitle.set(compact(x.title), x);
        };
        existing.forEach(register);

        values.forEach((x, i) => {
            const limits: Array<[keyof ParsedBatchRow, number]> = [
                ["title", 100],
                ["answer", 1200],
                ["keywords", 250],
                ["source", 100],
            ];
            const invalid =
                !x ||
                x.product !== MAEUM_PRODUCT ||
                !(MAEUM_CATEGORIES as readonly string[]).includes(x.category) ||
                typeof x.id !== "string" ||
                !/^[a-zA-Z0-9_-]{1,64}$/.test(x.id) ||
                FORBIDDEN_IDS.has(x.id) ||
                !Number.isInteger(x.priority) ||
                x.priority < 1 ||
                x.priority > 100 ||
                limits.some(
                    ([k, maxLen]) =>
                        typeof x[k] !== "string" ||
                        !compact(x[k]) ||
                        x[k].length > maxLen ||
                        sensitive(x[k])
                );

            if (invalid) {
                result.errors.push(i + 1);
                return;
            }

            const old = byId.get(x.id) || byTitle.get(compact(x.title));
            if (old) {
                if (compact(old.title) === compact(x.title) && old.answer.trim() === x.answer.trim()) {
                    result.duplicates++;
                } else {
                    result.conflicts++;
                }
                return;
            }

            const row: ParsedBatchRow = {
                id: x.id,
                category: x.category,
                title: x.title.trim(),
                keywords: x.keywords.trim(),
                answer: x.answer.trim(),
                source: x.source.trim(),
                priority: x.priority,
                version: 1,
                active: false,
                status: "draft",
                product: MAEUM_PRODUCT,
            };
            result.rows.push(row);
            register(row);
        });
    } catch {
        result.errors.push("형식");
    }

    return result;
}

export function extractKeywords(title: string): string {
    const words = [
        ...new Set(
            title
                .replace(/[^가-힣0-9a-zA-Z ]/g, " ")
                .split(/\s+/)
                .filter((w) => w.length >= 2)
        ),
    ];
    return words.slice(0, 6).join(", ") || "상담";
}
