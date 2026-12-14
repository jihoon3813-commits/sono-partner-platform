"use client";

import React, { useEffect, useState } from "react";
import type { NaverBlogPost } from "@/app/api/naver-blog/route";
import type { BlogContentBlock } from "@/app/api/naver-blog/post/route";

const BLOG_ID = "mylife0296";
const BLOG_LIST_URL = `https://blog.naver.com/PostList.naver?blogId=${BLOG_ID}`;

interface BlogApiResponse {
    blogId: string;
    blogUrl: string;
    blogTitle: string;
    blogDescription: string;
    posts: NaverBlogPost[];
}

interface BlogPostDetailResponse {
    blocks: BlogContentBlock[];
}

function extractLogNo(post: NaverBlogPost): string {
    const match = post.link.match(/\/(\d+)(?:\?|$)/) || post.id.match(/(\d+)$/);
    return match ? match[1] : "";
}

function BlogThumbnail({
    src,
    alt,
}: {
    src: string | null;
    alt: string;
}) {
    const [failed, setFailed] = useState(false);

    if (!src || failed) {
        return (
            <div className="blog-thumb-fallback" aria-hidden="true">
                <span className="blog-naver-badge">N</span>
                <span>NAVER BLOG</span>
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="blog-thumb-img"
            onError={() => setFailed(true)}
        />
    );
}

export default function MaeumNaverBlogSection() {
    const [posts, setPosts] = useState<NaverBlogPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const [selectedPost, setSelectedPost] = useState<{ post: NaverBlogPost; index: number } | null>(null);
    const [postBlocks, setPostBlocks] = useState<BlogContentBlock[]>([]);
    const [postLoading, setPostLoading] = useState(false);

    useEffect(() => {
        let active = true;

        async function loadPosts() {
            try {
                const res = await fetch(`/api/naver-blog?blogId=${BLOG_ID}&limit=10`, {
                    cache: "no-store",
                });
                if (!res.ok) throw new Error("Failed to load blog posts");
                const data: BlogApiResponse = await res.json();
                if (active) {
                    setPosts(Array.isArray(data.posts) ? data.posts.slice(0, 10) : []);
                    setError(false);
                }
            } catch {
                if (active) {
                    setError(true);
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadPosts();
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!selectedPost) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setSelectedPost(null);
            }
        };
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [selectedPost]);

    const openPostModal = async (post: NaverBlogPost, index: number) => {
        setSelectedPost({ post, index });
        setPostBlocks([]);

        const logNo = extractLogNo(post);
        if (!logNo) return;

        setPostLoading(true);
        try {
            const res = await fetch(`/api/naver-blog/post?blogId=${BLOG_ID}&logNo=${logNo}`, {
                cache: "no-store",
            });
            if (!res.ok) throw new Error("Failed to fetch post detail");
            const data: BlogPostDetailResponse = await res.json();
            setPostBlocks(Array.isArray(data.blocks) ? data.blocks : []);
        } catch {
            setPostBlocks([]);
        } finally {
            setPostLoading(false);
        }
    };

    return (
        <section id="naver-blog" className="naver-blog-section">
            <div className="wrap">
                <div className="blog-head">
                    <div>
                        <div className="eyebrow chapter">
                            <span className="chapter-no">07</span>네이버 블로그
                        </div>
                        <h2>소노아임레디 마음든든 블로그 소식</h2>
                        <p className="sectiondesc">
                            마음든든 상품 안내부터 잔금 보장 조건, 장례 준비와 비용까지 꼭 필요한 정보를 최신 글로 확인하세요.
                        </p>
                    </div>
                    <div className="blog-head-actions">
                        <a
                            href={BLOG_LIST_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="blog-portal-btn"
                        >
                            <span className="blog-naver-icon" aria-hidden="true">N</span>
                            <span>네이버 블로그 바로가기</span>
                            <span aria-hidden="true">↗</span>
                        </a>
                    </div>
                </div>

                {loading ? (
                    <div className="blog-loading" aria-label="블로그 글을 불러오는 중입니다">
                        <div className="blog-grid">
                            {Array.from({ length: 10 }).map((_, idx) => (
                                <div key={idx} className="blog-skeleton card" />
                            ))}
                        </div>
                    </div>
                ) : error || posts.length === 0 ? (
                    <div className="blog-empty">
                        <p>최신 블로그 글을 불러오지 못했습니다. 아래 버튼을 눌러 네이버 블로그에서 직접 확인해 주세요.</p>
                        <a
                            href={BLOG_LIST_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="button"
                        >
                            블로그에서 글 보기 <span>↗</span>
                        </a>
                    </div>
                ) : (
                    <div className="blog-grid">
                        {posts.map((post, idx) => (
                            <button
                                key={post.id}
                                type="button"
                                onClick={() => openPostModal(post, idx)}
                                className="blog-card"
                            >
                                <div className="blog-card-media">
                                    <BlogThumbnail src={post.thumbnail} alt={post.title} />
                                    <span className="blog-card-index">{String(idx + 1).padStart(2, "0")}</span>
                                </div>
                                <div className="blog-card-body">
                                    <div className="blog-meta-row">
                                        {idx === 0 && <span className="blog-new-pill">최신 글</span>}
                                        {post.category && (
                                            <span className="blog-cat-pill">{post.category}</span>
                                        )}
                                    </div>
                                    <h3>{post.title}</h3>
                                    <p>{post.excerpt}</p>
                                    <span className="blog-read-more">
                                        글 읽어보기 <span aria-hidden="true">→</span>
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {selectedPost && (
                <div
                    className="blog-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="blog-modal-title"
                    onClick={() => setSelectedPost(null)}
                >
                    <div className="blog-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="blog-modal-header">
                            <div className="blog-meta-row">
                                {selectedPost.index === 0 && <span className="blog-new-pill">최신 글</span>}
                                {selectedPost.post.category && (
                                    <span className="blog-cat-pill">{selectedPost.post.category}</span>
                                )}
                            </div>
                            <button
                                type="button"
                                className="blog-modal-close"
                                aria-label="모달 닫기"
                                onClick={() => setSelectedPost(null)}
                            >
                                ✕
                            </button>
                        </div>

                        <div className="blog-modal-body">
                            <h3 id="blog-modal-title" className="blog-modal-title">
                                {selectedPost.post.title}
                            </h3>

                            {postLoading ? (
                                <div className="blog-modal-loading">
                                    <p className="blog-modal-loading-msg">블로그 본문을 불러오는 중입니다...</p>
                                    <p className="blog-modal-paragraph">{selectedPost.post.excerpt}</p>
                                </div>
                            ) : postBlocks.length > 0 ? (
                                <div className="blog-modal-content">
                                    {postBlocks.map((block, idx) => {
                                        if (block.type === "heading") {
                                            return (
                                                <h4 key={idx} className="blog-modal-heading">
                                                    {block.text}
                                                </h4>
                                            );
                                        }
                                        if (block.type === "quote") {
                                            return (
                                                <blockquote key={idx} className="blog-modal-quote">
                                                    {block.text}
                                                </blockquote>
                                            );
                                        }
                                        if (block.type === "hr") {
                                            return <hr key={idx} className="blog-modal-hr" />;
                                        }
                                        if (block.type === "image") {
                                            return (
                                                <figure key={idx} className="blog-modal-figure">
                                                    <img
                                                        src={block.src}
                                                        alt={selectedPost.post.title}
                                                        referrerPolicy="no-referrer"
                                                    />
                                                </figure>
                                            );
                                        }
                                        return (
                                            <p key={idx} className="blog-modal-paragraph">
                                                {block.text}
                                            </p>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="blog-modal-content">
                                    {selectedPost.post.thumbnail && (
                                        <figure className="blog-modal-figure">
                                            <img
                                                src={selectedPost.post.thumbnail}
                                                alt={selectedPost.post.title}
                                                referrerPolicy="no-referrer"
                                            />
                                        </figure>
                                    )}
                                    <p className="blog-modal-paragraph">{selectedPost.post.excerpt}</p>
                                </div>
                            )}
                        </div>

                        <div className="blog-modal-footer">
                            <a
                                href={selectedPost.post.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="blog-portal-btn"
                            >
                                <span className="blog-naver-icon" aria-hidden="true">N</span>
                                <span>네이버 블로그 원문 보기</span>
                                <span aria-hidden="true">↗</span>
                            </a>
                            <button
                                type="button"
                                className="blog-modal-close-btn"
                                onClick={() => setSelectedPost(null)}
                            >
                                닫기
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
