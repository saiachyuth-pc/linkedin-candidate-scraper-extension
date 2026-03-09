/**
 * LinkedIn Candidate Scraper - Content Script
 * Extracts candidate information from LinkedIn profile pages
 */

(function () {
  'use strict';

  const PROFILE_STORAGE_KEY = 'linkedin_collected_profiles';

  // Helper: get text content safely
  function getText(el, selector) {
    if (!el) return '';
    const node = selector ? el.querySelector(selector) : el;
    return node ? (node.textContent || '').trim() : '';
  }

  // Helper: get all matching elements
  function getAllText(el, selector) {
    if (!el) return [];
    const nodes = el.querySelectorAll(selector);
    return Array.from(nodes).map((n) => (n.textContent || '').trim()).filter(Boolean);
  }

  // Extract profile data using multiple selector strategies (LinkedIn changes DOM frequently)
  function extractProfileData() {
    const data = {
      url: window.location.href,
      profileId: (window.location.pathname.match(/\/in\/([^/?]+)/) || [])[1] || '',
      name: '',
      headline: '',
      location: '',
      about: '',
      currentTitle: '',
      currentCompany: '',
      experience: [],
      education: [],
      skills: [],
      // Generic catch‑all of visible sections on the page
      sections: [],
      collectedAt: new Date().toISOString(),
    };

    // --- Name: h1 is typically the profile name ---
    const h1 = document.querySelector('h1');
    if (h1) data.name = getText(h1);

    // Fallback: text-heading-xlarge class
    const nameEl = document.querySelector('.text-heading-xlarge');
    if (!data.name && nameEl) data.name = getText(nameEl);

    // --- Headline: usually in div near the name ---
    const headlineSelectors = [
      '.text-body-medium.break-words',
      'div.text-body-medium',
      '[data-anonymize="headline"]',
    ];
    for (const sel of headlineSelectors) {
      const el = document.querySelector(sel);
      if (el && el.closest('section')?.querySelector('h1')) {
        data.headline = getText(el);
        break;
      }
    }
    if (!data.headline) {
      const introSection = document.querySelector('.pv-text-details__left-panel, [data-anonymize="headline"]');
      if (introSection) {
        const headlineEl = introSection.querySelector('.text-body-medium, span');
        if (headlineEl) data.headline = getText(headlineEl);
      }
    }

    // --- Location ---
    const locationSelectors = [
      '.text-body-small.inline.t-black--light',
      'span.text-body-small',
      '[data-anonymize="location"]',
    ];
    for (const sel of locationSelectors) {
      const el = document.querySelector(sel);
      if (el) {
        const text = getText(el);
        if (text && text.length < 100) {
          data.location = text;
          break;
        }
      }
    }

    // --- About section ---
    const aboutSection = document.querySelector('#about ~ .display-flex, section:has([id="about"])');
    if (aboutSection) {
      const aboutContent = aboutSection.querySelector('.inline-show-more-text, .pv-about__summary-text, .display-flex');
      if (aboutContent) data.about = getText(aboutContent);
    }
    const aboutById = document.querySelector('#about');
    if (!data.about && aboutById) {
      const parent = aboutById.closest('section');
      if (parent) data.about = getText(parent, '.inline-show-more-text, span');
    }

    // --- Experience ---
    const expSection = document.querySelector('#experience ~ .pvs-list__container, section[id="experience"] .pvs-list__container');
    const expItems = document.querySelectorAll('.pvs-list__paged-list-item, .pvs-entity--padded');
    let expList = expSection ? expSection.querySelectorAll('.pvs-list__paged-list-item, .pvs-entity--padded, li') : expItems;

    if (expList.length === 0) {
      expList = document.querySelectorAll('section[id="experience"] li, [data-section="experience"] li');
    }

    expList.forEach((item, index) => {
      const titleEl = item.querySelector('.t-bold span[aria-hidden], .mr1.t-bold span, .t-14.t-normal');
      const companyEl = item.querySelector('.t-14.t-normal.t-black--light, .t-14 span');
      const dateEl = item.querySelector('.pvs-entity__caption-wrapper, .t-14.t-normal.t-black--light');
      const descEl = item.querySelector('.pvs-entity__sub-components, .pvs-list__outer-container');

      const title = getText(titleEl) || getText(item, '.t-bold');
      const company = getText(companyEl);
      const duration = getText(dateEl);
      const description = getText(descEl);

      if (title || company) {
        const expEntry = { title, company, duration, description };
        data.experience.push(expEntry);

        // First experience entry is usually the current role
        if (index === 0) {
          if (!data.currentTitle && title) data.currentTitle = title;
          if (!data.currentCompany && company) data.currentCompany = company;
        }
      }
    });

    // --- Education ---
    const eduSection = document.querySelector('#education ~ .pvs-list__container, section[id="education"] .pvs-list__container');
    const eduItems = eduSection ? eduSection.querySelectorAll('li, .pvs-entity--padded') : document.querySelectorAll('section[id="education"] li');

    eduItems.forEach((item) => {
      const schoolEl = item.querySelector('.t-bold span, .mr1.hoverable-link-text');
      const degreeEl = item.querySelector('.t-14.t-normal span');
      const dateEl = item.querySelector('.pvs-entity__caption-wrapper');

      const school = getText(schoolEl);
      const degree = getText(degreeEl);
      const duration = getText(dateEl);

      if (school || degree) {
        data.education.push({ school, degree, duration });
      }
    });

    // --- Skills ---
    const skillsSection = document.querySelector('#skills ~ .pvs-list__container, section[id="skills"]');
    if (skillsSection) {
      const skillSpans = skillsSection.querySelectorAll('.t-bold span[aria-hidden], .pv-skill-categories-section__top-skills li span');
      data.skills = getAllText(skillsSection, 'span').filter((s) => s.length > 1 && s.length < 80);
    }

    // --- Generic section capture (best effort \"all visible info\") ---
    const mainEl = document.querySelector('main') || document.body;
    if (mainEl) {
      const sections = mainEl.querySelectorAll('section');
      sections.forEach((section) => {
        const headingEl =
          section.querySelector('h2 span[aria-hidden="true"]') ||
          section.querySelector('h2') ||
          section.querySelector('[id]');
        const heading = headingEl ? getText(headingEl) : '';
        const text = getText(section);

        if (text && text.length > 20) {
          data.sections.push({
            id: section.id || null,
            heading,
            text,
          });
        }
      });
    }

    return data;
  }

  // Save profile to chrome.storage
  async function saveProfile(profileData) {
    try {
      const result = await chrome.storage.local.get([PROFILE_STORAGE_KEY]);
      const profiles = result[PROFILE_STORAGE_KEY] || [];
      const existingIndex = profiles.findIndex((p) => p.url === profileData.url || p.profileId === profileData.profileId);
      if (existingIndex >= 0) {
        profiles[existingIndex] = { ...profiles[existingIndex], ...profileData };
      } else {
        profiles.unshift(profileData);
      }
      await chrome.storage.local.set({ [PROFILE_STORAGE_KEY]: profiles });
      return true;
    } catch (err) {
      console.error('[LinkedIn Scraper] Save error:', err);
      return false;
    }
  }

  // Main: wait for profile content to load, then extract and save
  function runScraper() {
    const isProfilePage = /linkedin\.com\/in\/[^/]+(\?|$|\/)/.test(window.location.href);
    if (!isProfilePage) return;

    // Small delay to allow dynamic content to render
    setTimeout(() => {
      const profileData = extractProfileData();
      if (profileData.name || profileData.headline || profileData.profileId) {
        saveProfile(profileData).then((ok) => {
          if (ok) {
            console.log('[LinkedIn Scraper] Profile collected:', profileData.name || profileData.profileId);
            showCollectedBadge();
          }
        });
      }
    }, 2000);
  }

  // Show a brief "Collected" badge on the page
  function showCollectedBadge() {
    const badge = document.createElement('div');
    badge.textContent = '✓ Profile collected';
    badge.style.cssText = `
      position: fixed; top: 80px; right: 20px; z-index: 99999;
      background: #0a66c2; color: white; padding: 8px 16px;
      border-radius: 6px; font-family: system-ui; font-size: 14px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2); animation: fadeIn 0.3s ease;
    `;
    document.body.appendChild(badge);
    setTimeout(() => badge.remove(), 3000);
  }

  // Listen for manual collect from popup
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.action === 'collectNow') {
      const profileData = extractProfileData();
      if (profileData.name || profileData.headline || profileData.profileId) {
        saveProfile(profileData).then((ok) => {
          if (ok) showCollectedBadge();
          sendResponse({ success: ok });
        });
      } else {
        sendResponse({ success: false });
      }
      return true; // async response
    }
  });

  // Run on load (with delay for dynamic content)
  runScraper();

  // Re-run on SPA navigation (LinkedIn changes URL without full reload)
  let lastUrl = location.href;
  setInterval(() => {
    if (location.href !== lastUrl && /linkedin\.com\/in\/[^/]+(\?|$|\/)/.test(location.href)) {
      lastUrl = location.href;
      runScraper();
    }
  }, 1500);
})();
