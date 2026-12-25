"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import faqDrafts from "@/lib/maeum-v2/faq-drafts.json";
import { MAEUM_CATEGORIES } from "@/lib/maeum-v2/types";

interface DraftItem {
    id: string;
    category: string;
    title: string;
    keywords: string;
    answer: string;
    source: string;
    priority: number;
}

export default function MaeumV2FaqReaderPage() {
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("전체");
    const items = faqDrafts as DraftItem[];

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return items.filter(
            (r) =>
                (category === "전체" || r.category === category) &&
                (!q || [r.title, r.keywords, r.answer, r.source].join(" ").toLowerCase().includes(q))
        );
    }, [items, search, category]);

    return (
        <div style={{ maxWidth: 960, margin: "0 auto", padding: "36px 20px 80px", fontFamily: "'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif", color: "#122f3f" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", borderBottom: "2px solid #122f3f", paddingBottom: 18, marginBottom: 24 }}>
                <div>
                    <p style={{ fontSize: 12, fontWeight: 700, color: "#007f72", margin: 0 }}>내부 운영자 검수용 원본 (승인 전 초안)</p>
                    <h1 style={{ fontSize: 26, fontWeight: 800, margin: "4px 0 0" }}>마음든든 5 FAQ 100문답</h1>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                    <button
                        type="button"
                        onClick={() => window.print()}
                        style={{ border: "1px solid #122f3f", background: "#fff", color: "#122f3f", padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" }}
                    >
                        인쇄하기
                    </button>
                    <Link
                        href="/products/maeum-v2"
                        style={{ background: "#007f72", color: "#fff", padding: "8px 14px", borderRadius: 8, fontSize: 13, fontWeight: 700, textDecoration: "none" }}
                    >
                        랜딩 미리보기
                    </Link>
                </div>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
                <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="예: 해약환급금, 지정인, 36회"
                    style={{ flex: 1, minWidth: 220, padding: "10px 14px", border: "1px solid #cbd9da", borderRadius: 8, fontSize: 14 }}
                />
                <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    style={{ padding: "10px 14px", border: "1px solid #cbd9da", borderRadius: 8, fontSize: 14, background: "#fff" }}
                >
                    <option value="전체">전체 카테고리 ({items.length})</option>
                    {MAEUM_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                    ))}
                </select>
                <button
                    type="button"
                    onClick={() => { setSearch(""); setCategory("전체"); }}
                    style={{ padding: "10px 14px", border: "1px solid #cbd9da", borderRadius: 8, background: "#f3f9f9", fontSize: 13, fontWeight: 700, cursor: "pointer" }}
                >
                    초기화
                </button>
            </div>

            <p style={{ fontSize: 13, color: "#506473", marginBottom: 18 }}>표시 중: <b>{filtered.length}건</b> / 전체 {items.length}건</p>

            <div style={{ display: "grid", gap: 12 }}>
                {filtered.map((item, idx) => (
                    <article key={item.id} style={{ border: "1px solid #dbe5e7", borderRadius: 10, padding: "16px 18px", background: "#fff" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#007f72", fontWeight: 700, marginBottom: 6 }}>
                            <span>{idx + 1}. {item.category}</span>
                            <span style={{ color: "#506473", fontWeight: 500 }}>· {item.id} · 우선순위 {item.priority}</span>
                        </div>
                        <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>{item.title}</h2>
                        <p style={{ fontSize: 14, color: "#2d3f4d", lineHeight: 1.65, margin: "0 0 8px", whiteSpace: "pre-line" }}>{item.answer}</p>
                        <div style={{ fontSize: 12, color: "#647783" }}>출처: {item.source} · 키워드: {item.keywords}</div>
                    </article>
                ))}
            </div>
        </div>
    );
}
