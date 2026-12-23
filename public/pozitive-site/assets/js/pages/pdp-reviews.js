"use strict";

import { qs, setText, createEl } from "../core/dom.js?v=5.4.0";
import { createIcon, createStarRow } from "../core/products-store.js?v=5.4.0";

/**
 * Renders verified customer reviews, rating summary, and 5-star breakdown bars.
 * @param {Element} root - Page root node.
 * @param {Object} p - Shared BE product record.
 * @returns {void}
 */
export function renderReviews(root, p) {
  const revs = Array.isArray(p.reviews) ? p.reviews : [];
  const totalCount = Math.max(Number(p.reviewCount) || 0, revs.length);
  const summary = qs('[data-js="rev-summary"]', root);
  const bars = qs('[data-js="rev-bars"]', root);
  const list = qs('[data-js="rev-list"]', root);

  if (summary) summary.hidden = totalCount === 0;
  if (totalCount > 0 && Number(p.avgRating) > 0) {
    setText(qs('[data-js="rev-score"]', root), Number(p.avgRating).toFixed(1));
    setText(
      qs('[data-js="rev-count"]', root),
      revs.length > 0 ? `Based on ${revs.length} verified reviews` : `Based on ${totalCount} customer ratings`
    );
    const scoreStars = qs('[data-js="rev-stars"]', root);
    if (scoreStars) {
      scoreStars.textContent = "";
      scoreStars.append(createStarRow(p.avgRating));
    }
  }

  if (bars) {
    bars.textContent = "";
    bars.hidden = revs.length === 0;
    if (revs.length > 0) {
      for (let s = 5; s >= 1; s -= 1) {
        const count = revs.filter((r) => Math.round(r.rating) === s).length;
        const row = createEl("div", { className: "rev-bar-row" });
        const meter = createEl("progress", {
          className: "rev-bar-meter",
          attrs: { max: String(revs.length), value: String(count) }
        });
        row.append(createEl("span", { text: `${s} Stars` }), meter, createEl("span", { text: String(count) }));
        bars.append(row);
      }
    }
  }

  if (!list) return;
  list.textContent = "";
  if (revs.length === 0) {
    list.append(createEl("p", {
      className: "pdp-buy__summary",
      text: totalCount > 0
        ? "Individual written reviews are not yet published for this model. Call (815) 909-5272 to speak with a Shorewood technician about field reliability."
        : "No homeowner reviews have been posted for this model yet. Call (815) 909-5272 to ask a Shorewood technician about field reliability."
    }));
    return;
  }

  for (const r of revs) {
    const card = createEl("article", { className: "review-card" });
    const head = createEl("div", { className: "review-card__head" });
    const left = createEl("div");
    left.append(createEl("strong", { text: r.reviewer_name }));
    if (r.is_verified_purchase) {
      left.append(createEl("span", { className: "review-card__verified", text: "Verified Purchase" }));
    }
    const dateStr = r.created_at
      ? new Date(r.created_at).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })
      : "";
    head.append(left, createEl("span", { className: "review-card__date", text: dateStr }));

    const voteBtn = createEl("button", {
      className: "review-vote-btn",
      attrs: { type: "button", "data-js": "review-vote", "data-votes": String(r.helpful_votes || 0) }
    });
    voteBtn.append(
      createIcon("icon-thumb-up", 14),
      createEl("span", { text: `Helpful (${r.helpful_votes || 0})`, attrs: { "data-js": "vote-label" } })
    );

    card.append(
      head,
      createStarRow(r.rating),
      createEl("h3", { className: "review-card__title", text: r.title }),
      createEl("p", { className: "review-card__text", text: r.review_text }),
      voteBtn
    );
    list.append(card);
  }
}
