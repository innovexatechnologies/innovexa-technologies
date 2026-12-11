/* ==========================================================================
   INNOVEXA TECHNOLOGIES — REVIEWS PAGE (PUBLIC VIEW + PENDING SUBMISSION)
   ========================================================================== */
(function () {
  'use strict';

  var DB = window.InnovexaDB;
  if (!DB) return;

  var esc = DB.escapeHtml;
  var grid = document.getElementById('reviewsGrid');
  var filterBar = document.getElementById('reviewsFilterBar');
  var avgEl = document.getElementById('avgRatingValue');
  var countEl = document.getElementById('totalReviewsCount');
  var starsEl = document.getElementById('avgRatingStars');

  var allApprovedReviews = [];
  var activeServiceFilter = 'all';

  /* ---------- Interactive Star Picker ---------- */
  var ratingInput = document.getElementById('reviewRating');
  var starButtons = document.querySelectorAll('.star-btn');
  var starLabel = document.getElementById('starPickerLabel');
  var RATING_LABELS = {
    1: '1 / 5 — Needs Improvement',
    2: '2 / 5 — Fair',
    3: '3 / 5 — Good',
    4: '4 / 5 — Very Good',
    5: '5 / 5 — Exceptional'
  };

  function paintStars(value, className) {
    starButtons.forEach(function (btn) {
      var val = Number(btn.dataset.value);
      btn.classList.toggle(className, val <= value);
      if (className === 'is-active') {
        btn.setAttribute('aria-pressed', val === value ? 'true' : 'false');
      }
    });
  }

  starButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var val = Number(btn.dataset.value);
      ratingInput.value = String(val);
      paintStars(val, 'is-active');
      if (starLabel) starLabel.textContent = RATING_LABELS[val] || (val + ' / 5');
    });

    btn.addEventListener('mouseenter', function () {
      paintStars(Number(btn.dataset.value), 'is-hover');
    });

    btn.addEventListener('mouseleave', function () {
      paintStars(0, 'is-hover');
    });
  });

  /* ---------- Character Counter ---------- */
  var MIN_REVIEW_LEN = 15;
  var MAX_REVIEW_LEN = 220;
  var MAX_NAME_LEN = 50;

  var reviewTextarea = document.getElementById('reviewMessage');
  var charCounter = document.getElementById('reviewCharCount');
  if (reviewTextarea && charCounter) {
    reviewTextarea.addEventListener('input', function () {
      charCounter.textContent = reviewTextarea.value.length + ' / ' + MAX_REVIEW_LEN;
    });
  }

  /* ---------- Render Approved Reviews ---------- */
  function updateSummary(reviews) {
    if (!reviews.length) {
      if (avgEl) avgEl.innerHTML = '5.0 <small>/ 5</small>';
      if (countEl) countEl.textContent = '0 verified client reviews';
      if (starsEl) starsEl.textContent = '★★★★★';
      return;
    }
    var avg = (reviews.reduce(function (sum, r) { return sum + Number(r.rating || 5); }, 0) / reviews.length).toFixed(1);
    if (avgEl) avgEl.innerHTML = esc(avg) + ' <small>/ 5</small>';
    if (countEl) countEl.textContent = reviews.length + ' approved ' + (reviews.length === 1 ? 'review' : 'reviews');
    var rounded = Math.round(Number(avg));
    if (starsEl) starsEl.textContent = '★'.repeat(rounded) + '☆'.repeat(5 - rounded);
  }

  function renderReviewCard(review, idx) {
    var rating = Math.max(1, Math.min(5, Number(review.rating) || 5));
    var stars = '★'.repeat(rating) + '☆'.repeat(5 - rating);
    var initials = (review.reviewer_name || 'C')
      .split(/\s+/)
      .slice(0, 2)
      .map(function (part) { return part[0] || ''; })
      .join('')
      .toUpperCase();
    var roleText = [review.reviewer_role, review.company].filter(Boolean).join(' · ') || 'Verified Client';

    return (
      '<article class="review-card reveal in-view' + (review.is_featured ? ' is-featured' : '') + '" style="--reveal-i:' + idx + '">' +
        '<div class="review-card-top">' +
          '<div class="stars" aria-label="' + rating + ' out of 5 stars">' + stars + '</div>' +
          '<span class="review-service-pill">' + esc(review.service_type || 'Product & Web') + '</span>' +
        '</div>' +
        '<p class="review-card-quote">“' + esc(review.review_text) + '”</p>' +
        '<div class="review-card-author">' +
          '<div class="review-avatar">' + esc(initials) + '</div>' +
          '<div class="review-author-meta">' +
            '<strong>' + esc(review.reviewer_name) + '</strong>' +
            '<span>' + esc(roleText) + (review.created_at ? ' · ' + esc(DB.formatDate(review.created_at)) : '') + '</span>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderReviewsList() {
    if (!grid) return;
    var filtered = allApprovedReviews.filter(function (r) {
      return activeServiceFilter === 'all' || (r.service_type || '').toLowerCase() === activeServiceFilter.toLowerCase();
    });

    if (!filtered.length) {
      grid.innerHTML =
        '<div style="grid-column:1/-1;text-align:center;padding:42px 20px;border:1px dashed var(--line-strong);border-radius:16px;color:var(--silver-dim);">' +
          '<p>No approved reviews in this category yet. Be the first to share your experience below!</p>' +
        '</div>';
      return;
    }

    grid.innerHTML = filtered.map(renderReviewCard).join('');
  }

  if (filterBar) {
    filterBar.querySelectorAll('.rv-filter-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterBar.querySelectorAll('.rv-filter-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        activeServiceFilter = btn.dataset.service || 'all';
        renderReviewsList();
      });
    });
  }

  async function loadReviews() {
    if (!DB.isConfigured()) {
      // Keep initial fallback count in sync with static HTML cards
      updateSummary([
        { rating: 5 },
        { rating: 5 },
        { rating: 5 }
      ]);
      return;
    }

    try {
      var data = await DB.fetchApprovedReviews();
      if (!data) return;
      allApprovedReviews = data;
      updateSummary(allApprovedReviews);
      renderReviewsList();
    } catch (err) {
      console.error('Failed to load approved reviews:', err);
    }
  }

  /* ---------- Public Review Submission ---------- */
  var form = document.getElementById('reviewSubmitForm');
  var statusBox = document.getElementById('reviewSubmitStatus');
  var submitBtn = document.getElementById('reviewSubmitBtn');

  function setFormStatus(message, type) {
    if (!statusBox) return;
    statusBox.textContent = message;
    statusBox.className = 'review-submit-status show ' + (type === 'success' ? 'success' : 'error');
  }

  if (form) {
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (statusBox) statusBox.className = 'review-submit-status';

      // Honeypot check
      var hp = document.getElementById('reviewWebsiteHp');
      if (hp && hp.value.trim()) return;

      var name = document.getElementById('reviewerName').value.trim();
      var role = document.getElementById('reviewerRole').value.trim();
      var company = document.getElementById('reviewerCompany').value.trim();
      var service = document.getElementById('reviewService').value;
      var email = document.getElementById('reviewerEmail').value.trim();
      var rating = Number(ratingInput.value) || 5;
      var message = reviewTextarea.value.trim();

      if (name.length < 2 || name.length > MAX_NAME_LEN) {
        setFormStatus('Please enter your name (2–' + MAX_NAME_LEN + ' characters).', 'error');
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setFormStatus('Please enter a valid email address or leave it blank.', 'error');
        return;
      }
      if (message.length < MIN_REVIEW_LEN || message.length > MAX_REVIEW_LEN) {
        setFormStatus('Your review must be between ' + MIN_REVIEW_LEN + ' and ' + MAX_REVIEW_LEN + ' characters.', 'error');
        return;
      }

      var originalBtnHtml = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';

      try {
        await DB.submitPublicReview({
          reviewer_name: name,
          reviewer_role: role || 'Client',
          company: company,
          service_type: service,
          rating: rating,
          review_text: message,
          reviewer_email: email
        });

        form.reset();
        ratingInput.value = '5';
        paintStars(5, 'is-active');
        if (starLabel) starLabel.textContent = RATING_LABELS[5];
        if (charCounter) charCounter.textContent = '0 / ' + MAX_REVIEW_LEN;

        setFormStatus(
          'Thank you! Your review has been submitted and is awaiting verification. Once approved, it will appear on this page.',
          'success'
        );
      } catch (err) {
        setFormStatus(err.message || 'Unable to submit review right now. Please try again.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', loadReviews);
})();
