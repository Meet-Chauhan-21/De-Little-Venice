document.addEventListener('DOMContentLoaded', () => {
  // Match these selectors to the existing HTML structure in index.html.
  const siteHeader = document.querySelector('.site-header');
  const navbar = document.querySelector('.navbar');
  const navToggle = document.querySelector('.nav-toggle');
  const navPanel = document.querySelector('.nav-panel');
  const navLinks = Array.from(document.querySelectorAll('.nav-links a, .nav-panel .btn, .hero-actions a, .btn[href^="#"]'));
  const heroSection = document.querySelector('#home');
  const heroSlides = Array.from(document.querySelectorAll('.hero-slide'));
  const menuTabs = Array.from(document.querySelectorAll('.menu-tab'));
  const menuPanels = Array.from(document.querySelectorAll('.menu-panel'));
  const dataAosElements = Array.from(document.querySelectorAll('[data-aos]'));
  const reviewGrid = document.querySelector('.review-grid');
  const reviewCards = Array.from(document.querySelectorAll('.review-card'));
  const galleryImages = Array.from(document.querySelectorAll('.gallery-item img'));
  const contactSection = document.querySelector('#contact');

  if (!siteHeader || !navbar) {
    return;
  }

  const MOBILE_BREAKPOINT = 768;
  const SCROLL_OFFSET_BUFFER = 12;
  const AUTO_ROTATE_DELAY = 1500;
  const STAR_COLOR = '#c9a24b';
  const STAR_EMPTY_COLOR = 'rgba(255, 248, 240, 0.38)';

  let activeMenuIndex = 0;
  let menuSearchQuery = '';
  let applyMenuSearch = () => {};
  let lightboxState = { isOpen: false, index: 0 };
  let reviewState = { activeIndex: 0, timerId: null };
  let toastTimerId = null;

  // Create a small toast notification for table-booking prompts and other short messages.
  const createToast = () => {
    const toast = document.createElement('div');
    toast.id = 'toast-notification';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.style.cssText = [
      'position:fixed',
      'left:50%',
      'bottom:1.25rem',
      'z-index:4000',
      'transform:translate(-50%, 120%)',
      'opacity:0',
      'pointer-events:none',
      'min-width:min(92vw, 28rem)',
      'padding:0.95rem 1.15rem',
      'border-radius:999px',
      'background:linear-gradient(135deg, #6b1e2a, #4e121b)',
      'color:#fff8f0',
      'box-shadow:0 18px 40px rgba(43,43,43,0.24)',
      'text-align:center',
      'font-weight:600',
      'letter-spacing:0.01em',
      'transition:opacity 0.3s ease, transform 0.3s ease'
    ].join(';');
    document.body.appendChild(toast);
    return toast;
  };

  const toast = createToast();

  // Show a toast message and auto-hide it after a short delay.
  const showToast = (message) => {
    toast.textContent = message;
    toast.style.opacity = '1';
    toast.style.transform = 'translate(-50%, 0)';
    clearTimeout(toastTimerId);
    toastTimerId = window.setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translate(-50%, 120%)';
    }, 2800);
  };

  // Compute a scroll target with header offset so anchored sections are not hidden behind the sticky navbar.
  const scrollToTarget = (targetId) => {
    const target = document.querySelector(targetId);
    if (!target) {
      return;
    }

    const headerHeight = siteHeader.offsetHeight || 0;
    const targetTop = window.scrollY + target.getBoundingClientRect().top - headerHeight - SCROLL_OFFSET_BUFFER;
    window.scrollTo({ top: Math.max(targetTop, 0), behavior: 'smooth' });
  };

  // Open or close the mobile navigation panel with inline transition states.
  const setMobileNavState = (isOpen) => {
    const isMobile = window.innerWidth < MOBILE_BREAKPOINT;

    navToggle.setAttribute('aria-expanded', String(isOpen));
    navToggle.classList.toggle('active', isOpen);
    navPanel.classList.toggle('active', isOpen);

    // Update hamburger / close icon
    const toggleSpan = navToggle.querySelector('span');
    if (toggleSpan) {
      toggleSpan.innerHTML = isOpen ? '&#10005;' : '&#9776;';
    }

    if (!isMobile) {
      navPanel.style.removeProperty('opacity');
      navPanel.style.removeProperty('transform');
      navPanel.style.removeProperty('max-height');
      navPanel.style.removeProperty('overflow');
      navPanel.style.removeProperty('pointer-events');
      navPanel.style.removeProperty('visibility');
      navPanel.style.removeProperty('transition');
      navPanel.style.removeProperty('display');
      return;
    }

    navPanel.style.display = 'grid';
    navPanel.style.overflow = 'hidden';
    navPanel.style.transition = 'opacity 0.3s ease, transform 0.3s ease, max-height 0.3s ease';

    if (isOpen) {
      navPanel.style.opacity = '1';
      navPanel.style.transform = 'translateY(0)';
      navPanel.style.maxHeight = `${navPanel.scrollHeight + 16}px`;
      navPanel.style.pointerEvents = 'auto';
      navPanel.style.visibility = 'visible';
    } else {
      navPanel.style.opacity = '0';
      navPanel.style.transform = 'translateY(-0.4rem)';
      navPanel.style.maxHeight = '0';
      navPanel.style.pointerEvents = 'none';
      // Delay visibility: hidden until slide-up transition completes
      setTimeout(() => {
        if (!navToggle.classList.contains('active')) {
          navPanel.style.visibility = 'hidden';
        }
      }, 300);
    }
  };

  // Keep the sticky navbar state in sync with scroll position past the hero section.
  const updateStickyNavbar = () => {
    const heroBottom = heroSection ? heroSection.offsetHeight : window.innerHeight;
    const isScrolled = window.scrollY > Math.max(heroBottom - siteHeader.offsetHeight, 48);
    siteHeader.classList.toggle('scrolled', isScrolled);
    navbar.classList.toggle('scrolled', isScrolled);
  };

  // Normalize menu panel visibility and active tab state when switching categories.
  const showMenuPanel = (panelIndex) => {
    menuPanels.forEach((panel, index) => {
      const shouldShow = index === panelIndex;
      panel.style.display = shouldShow ? 'block' : 'none';
      panel.style.opacity = shouldShow ? '1' : '0';
      panel.style.transform = shouldShow ? 'translateY(0)' : 'translateY(12px)';
      panel.style.transition = 'opacity 0.28s ease, transform 0.28s ease';
      panel.setAttribute('aria-hidden', String(!shouldShow));
    });

    menuTabs.forEach((tab, index) => {
      tab.classList.toggle('active', index === panelIndex);
      tab.setAttribute('aria-selected', String(index === panelIndex));
    });

    activeMenuIndex = panelIndex;

    if (menuSearchQuery) {
      applyMenuSearch();
    }
  };

  // Set up an IntersectionObserver that adds aos-animate only once per element.
  const initScrollReveal = () => {
    if (!('IntersectionObserver' in window)) {
      dataAosElements.forEach((element) => {
        element.classList.add('aos-animate');
      });
      return;
    }

    const observer = new IntersectionObserver((entries, io) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }

        entry.target.classList.add('aos-animate');
        io.unobserve(entry.target);
      });
    }, {
      threshold: 0.15,
      rootMargin: '0px 0px -8% 0px'
    });

    dataAosElements.forEach((element) => observer.observe(element));
  };

  // Rotate the hero background images with a gentle cross-fade.
  const initHeroSlideshow = () => {
    if (heroSlides.length < 2) {
      return;
    }

    let activeIndex = Math.max(heroSlides.findIndex((slide) => slide.classList.contains('is-active')), 0);

    const setActiveSlide = (nextIndex) => {
      heroSlides.forEach((slide, index) => {
        const isActive = index === nextIndex;
        slide.classList.toggle('is-active', isActive);
        slide.setAttribute('aria-hidden', String(!isActive));
        slide.style.opacity = isActive ? '1' : '0';
        slide.style.zIndex = isActive ? '1' : '0';
        slide.style.transform = isActive ? 'scale(1)' : 'scale(1.01)';
      });

      activeIndex = nextIndex;
    };

    const advanceSlide = () => {
      setActiveSlide((activeIndex + 1) % heroSlides.length);
    };

    heroSlides.forEach((slide, index) => {
      slide.setAttribute('aria-hidden', String(index !== activeIndex));
    });

    setActiveSlide(activeIndex);

    window.setInterval(advanceSlide, AUTO_ROTATE_DELAY);
  };

  // Build a star-rating element with partial fill support using layered spans and inline width clipping.
  const createStarRating = (rating) => {
    const normalizedRating = Math.max(0, Math.min(5, Number.parseFloat(rating) || 0));
    const percentage = (normalizedRating / 5) * 100;

    const wrapper = document.createElement('span');
    wrapper.className = 'star-rating';
    wrapper.setAttribute('aria-hidden', 'true');
    wrapper.style.cssText = 'display:inline-block; position:relative; line-height:1; letter-spacing:0.14em; font-size:1rem; white-space:nowrap;';

    const empty = document.createElement('span');
    empty.textContent = '★★★★★';
    empty.style.cssText = `color:${STAR_EMPTY_COLOR};`;

    const filled = document.createElement('span');
    filled.textContent = '★★★★★';
    filled.style.cssText = [
      'position:absolute',
      'left:0',
      'top:0',
      `width:${percentage}%`,
      `color:${STAR_COLOR}`,
      'overflow:hidden',
      'white-space:nowrap'
    ].join(';');

    wrapper.appendChild(empty);
    wrapper.appendChild(filled);
    return wrapper;
  };

  // Transform any textual rating indicators into consistent gold star visuals.
  const initStarRatings = () => {
    const ratingTargets = [];

    const firstBadge = document.querySelector('.hero-badges .badge');
    if (firstBadge) {
      ratingTargets.push({ element: firstBadge, rating: 4.3 });
    }

    reviewCards.forEach((card) => {
      const starsLine = card.querySelector('.stars');
      const label = starsLine?.getAttribute('aria-label') || '';
      const match = label.match(/([0-9]+(?:\.[0-9]+)?)/);
      if (starsLine && match) {
        ratingTargets.push({ element: starsLine, rating: Number.parseFloat(match[1]) });
      }
    });

    ratingTargets.forEach(({ element, rating }) => {
      const originalText = element.textContent.trim();
      const ratingText = Number.isFinite(rating) ? rating.toFixed(1).replace(/\.0$/, '') : originalText;
      const starRating = createStarRating(rating);
      element.textContent = '';
      element.style.display = 'inline-flex';
      element.style.alignItems = 'center';
      element.style.gap = '0.55rem';

      const ratingLabel = document.createElement('span');
      ratingLabel.textContent = ratingText;
      ratingLabel.style.cssText = 'font-weight:700; color:inherit;';

      element.appendChild(ratingLabel);
      element.appendChild(starRating);
    });
  };

  // Open the booking toast, then scroll to the contact section so users can call directly.
  const handleBookTableAction = () => {
    if (contactSection) {
      scrollToTarget('#contact');
    }
    showToast('Please call 096874 03000 to book a table');
  };

  // Bind click handlers for smooth scroll navigation and special booking actions.
  const initSmoothScrollNavigation = () => {
    document.addEventListener('click', (event) => {
      const anchor = event.target.closest('a[href^="#"]');
      if (!anchor) {
        return;
      }

      const href = anchor.getAttribute('href');
      if (!href || href === '#') {
        return;
      }

      const target = document.querySelector(href);
      if (!target) {
        return;
      }

      event.preventDefault();

      const isBookTableTrigger = anchor.classList.contains('btn-primary') && anchor.closest('.navbar');
      if (isBookTableTrigger || anchor.textContent.trim().toLowerCase() === 'book a table') {
        handleBookTableAction();
      } else {
        scrollToTarget(href);
      }

      if (window.innerWidth < MOBILE_BREAKPOINT) {
        setMobileNavState(false);
      }
    });
  };

  // Wire the hamburger menu button and auto-close the menu when a nav link is selected.
  const initMobileNavigation = () => {
    if (!navToggle || !navPanel) {
      return;
    }

    const syncMobileNav = () => {
      if (window.innerWidth < MOBILE_BREAKPOINT) {
        setMobileNavState(false);
      } else {
        setMobileNavState(true);
        navToggle.setAttribute('aria-expanded', 'false');
        navToggle.classList.remove('active');
        navPanel.classList.remove('active');
      }
    };

    navToggle.addEventListener('click', () => {
      const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
      setMobileNavState(!isOpen);
    });

    navPanel.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        setMobileNavState(false);
      }
    });

    window.addEventListener('resize', syncMobileNav, { passive: true });
    syncMobileNav();
  };

  // Filter menu panels by category tab and animate the switch with a soft fade/slide.
  const initMenuFiltering = () => {
    if (!menuTabs.length || !menuPanels.length) {
      return;
    }

    menuTabs.forEach((tab, index) => {
      tab.addEventListener('click', () => {
        if (index === activeMenuIndex) {
          return;
        }
        showMenuPanel(index);
      });
    });

    showMenuPanel(0);
  };

  // Filter menu items live by English or Gujarati name while keeping the current tab system intact.
  const initMenuSearch = () => {
    const menuSearch = document.querySelector('#menuSearch');
    const menuPanelsWrapper = document.querySelector('.menu-panels');
    const menuCards = Array.from(document.querySelectorAll('.menu-card[data-category]'));

    if (!menuSearch || !menuPanels.length || !menuCards.length) {
      return;
    }

    const emptyState = document.createElement('p');
    emptyState.setAttribute('aria-live', 'polite');
    emptyState.style.cssText = 'display:none; margin:1rem auto 0; text-align:center; color:#6e645e; font-style:italic;';
    emptyState.textContent = 'No menu items match your search.';
    menuPanelsWrapper?.insertAdjacentElement('afterend', emptyState);

    applyMenuSearch = () => {
      menuSearchQuery = menuSearch.value.trim().toLowerCase();

      if (!menuSearchQuery) {
        emptyState.style.display = 'none';
        menuCards.forEach((card) => {
          card.hidden = false;
          card.style.display = '';
        });
        showMenuPanel(activeMenuIndex);
        return;
      }

      let visibleCount = 0;

      menuPanels.forEach((panel) => {
        panel.style.display = 'block';
        panel.style.opacity = '1';
        panel.style.transform = 'translateY(0)';
        panel.setAttribute('aria-hidden', 'false');
      });

      menuCards.forEach((card) => {
        const matches = card.textContent.toLowerCase().includes(menuSearchQuery);
        card.hidden = !matches;
        card.style.display = matches ? '' : 'none';
        if (matches) {
          visibleCount += 1;
        }
      });

      menuPanels.forEach((panel) => {
        const hasVisibleCards = Array.from(panel.querySelectorAll('.menu-card[data-category]')).some((card) => !card.hidden);
        panel.style.display = hasVisibleCards ? 'block' : 'none';
        panel.setAttribute('aria-hidden', String(!hasVisibleCards));
      });

      menuTabs.forEach((tab, index) => {
        tab.classList.toggle('active', index === activeMenuIndex);
        tab.setAttribute('aria-selected', String(index === activeMenuIndex));
      });

      emptyState.style.display = visibleCount ? 'none' : 'block';
    };

    menuSearch.addEventListener('input', applyMenuSearch);
    menuSearch.addEventListener('search', applyMenuSearch);
  };

  // Restructure menu cards dynamically on startup to display Cart actions & price
  const initMenuAddToCart = () => {
    const menuItems = document.querySelectorAll('.menu-card.menu-item');
    menuItems.forEach((card) => {
      const priceEl = card.querySelector('.price');
      if (!priceEl) return;
      
      const priceText = priceEl.textContent.trim();
      const match = priceText.match(/₹\s*(\d+)/);
      
      // Remove inline styles to allow CSS grid/flex handling cleanly
      card.removeAttribute('style');
      
      if (match) {
        const priceVal = parseInt(match[1], 10);
        const name = card.querySelector('h3').textContent.trim();
        
        // Remove old price
        priceEl.remove();
        
        // Build new flex actions container
        const actionsWrap = document.createElement('div');
        actionsWrap.className = 'menu-item-action-wrapper';
        
        const newPrice = document.createElement('span');
        newPrice.className = 'menu-item-price';
        newPrice.textContent = `₹${priceVal}`;
        
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn-add-to-cart';
        addBtn.setAttribute('aria-label', `Add ${name} to cart`);
        addBtn.setAttribute('data-name', name);
        addBtn.setAttribute('data-price', priceVal);
        addBtn.innerHTML = `
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="9" cy="21" r="1"></circle>
            <circle cx="20" cy="21" r="1"></circle>
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
          </svg>
        `;
        
        actionsWrap.appendChild(newPrice);
        actionsWrap.appendChild(addBtn);
        card.appendChild(actionsWrap);
      } else {
        // Price on request, replace old price with nice class
        priceEl.className = 'menu-item-price-on-request';
      }
    });
  };

  // Cart logic & drawer manager
  let cart = [];
  try {
    const savedCart = localStorage.getItem('delittlevenice_cart');
    if (savedCart) {
      cart = JSON.parse(savedCart);
    }
  } catch (e) {
    console.error("Failed to parse cart", e);
  }

  const saveCart = () => {
    try {
      localStorage.setItem('delittlevenice_cart', JSON.stringify(cart));
    } catch (e) {
      console.error("Failed to save cart", e);
    }
  };

  const initCartSystem = () => {
    // 1. Create Floating Cart Button
    const floatCartBtn = document.createElement('button');
    floatCartBtn.type = 'button';
    floatCartBtn.className = 'floating-cart';
    floatCartBtn.setAttribute('aria-label', 'Open order cart');
    floatCartBtn.innerHTML = `
      <div class="cart-icon-wrap">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="9" cy="21" r="1"></circle>
          <circle cx="20" cy="21" r="1"></circle>
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
        </svg>
        <span class="cart-badge">0</span>
      </div>
      <span class="cart-btn-label">My Order</span>
    `;
    document.body.appendChild(floatCartBtn);

    // 2. Create Cart Drawer Modal
    const cartModal = document.createElement('div');
    cartModal.id = 'cartModal';
    cartModal.className = 'custom-modal';
    cartModal.innerHTML = `
      <div class="modal-backdrop"></div>
      <div class="modal-container cart-drawer">
        <div class="modal-header">
          <h2>Your Order Cart</h2>
          <button type="button" class="btn-close-modal" aria-label="Close cart">&times;</button>
        </div>
        <div class="modal-body cart-body">
          <div class="cart-empty-state">
            <p>Your cart is empty. Add delicious items from our menu!</p>
            <a href="#menu" class="btn btn-primary btn-close-cart-anchor">Explore Menu</a>
          </div>
          <div class="cart-items-list"></div>
          <div class="cart-notes-wrapper">
            <label for="cartSpecialInstructions">Special Instructions (Optional)</label>
            <textarea id="cartSpecialInstructions" placeholder="e.g. Less spicy, Jain preparation, no onions, etc." rows="2"></textarea>
          </div>
        </div>
        <div class="modal-footer cart-footer">
          <div class="cart-summary-row">
            <span>Total Amount:</span>
            <strong class="cart-total-price">₹0</strong>
          </div>
          <button type="button" class="btn btn-primary btn-send-whatsapp-order">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" style="margin-right:0.4rem;vertical-align:middle;display:inline-block;">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.067 2.875 1.218 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.746.953 3.71 1.458 5.704 1.459h.005c6.56 0 11.9-5.336 11.902-11.896a11.825 11.825 0 00-3.48-8.413z"/>
            </svg>
            Send Order on WhatsApp
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(cartModal);

    // DOM selectors
    const cartBadge = floatCartBtn.querySelector('.cart-badge');
    const itemsListContainer = cartModal.querySelector('.cart-items-list');
    const emptyStateElement = cartModal.querySelector('.cart-empty-state');
    const totalPriceEl = cartModal.querySelector('.cart-total-price');
    const closeBtn = cartModal.querySelector('.btn-close-modal');
    const closeAnchor = cartModal.querySelector('.btn-close-cart-anchor');
    const backdrop = cartModal.querySelector('.modal-backdrop');
    const sendOrderBtn = cartModal.querySelector('.btn-send-whatsapp-order');
    const instructionsInput = cartModal.querySelector('#cartSpecialInstructions');

    const updateCartUI = () => {
      const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);
      cartBadge.textContent = totalCount;
      floatCartBtn.classList.toggle('has-items', totalCount > 0);

      itemsListContainer.innerHTML = '';
      if (cart.length === 0) {
        emptyStateElement.style.display = 'block';
        itemsListContainer.style.display = 'none';
        totalPriceEl.textContent = '₹0';
      } else {
        emptyStateElement.style.display = 'none';
        itemsListContainer.style.display = 'block';

        let totalAmount = 0;
        cart.forEach((item, idx) => {
          const itemTotal = item.price * item.quantity;
          totalAmount += itemTotal;

          const row = document.createElement('div');
          row.className = 'cart-item-row';
          row.innerHTML = `
            <div class="cart-item-info">
              <h4>${item.name}</h4>
              <span>₹${item.price} each</span>
            </div>
            <div class="cart-item-qty-actions">
              <button type="button" class="btn-qty-minus" data-index="${idx}">-</button>
              <span class="qty-count">${item.quantity}</span>
              <button type="button" class="btn-qty-plus" data-index="${idx}">+</button>
              <button type="button" class="btn-item-delete" data-index="${idx}" aria-label="Remove item">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
              </button>
            </div>
          `;
          itemsListContainer.appendChild(row);
        });

        totalPriceEl.textContent = `₹${totalAmount}`;
      }
    };

    const toggleCartModal = (show) => {
      cartModal.classList.toggle('open', show);
      document.body.classList.toggle('modal-open', show);
      if (show) {
        updateCartUI();
      }
    };

    floatCartBtn.addEventListener('click', () => toggleCartModal(true));
    closeBtn.addEventListener('click', () => toggleCartModal(false));
    closeAnchor.addEventListener('click', () => toggleCartModal(false));
    backdrop.addEventListener('click', () => toggleCartModal(false));

    itemsListContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;

      const idx = parseInt(btn.getAttribute('data-index'), 10);
      if (isNaN(idx)) return;

      if (btn.classList.contains('btn-qty-plus')) {
        cart[idx].quantity += 1;
      } else if (btn.classList.contains('btn-qty-minus')) {
        if (cart[idx].quantity > 1) {
          cart[idx].quantity -= 1;
        } else {
          cart.splice(idx, 1);
        }
      } else if (btn.classList.contains('btn-item-delete')) {
        cart.splice(idx, 1);
      }

      saveCart();
      updateCartUI();
    });

    document.body.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-add-to-cart');
      if (!btn) return;

      const name = btn.getAttribute('data-name');
      const price = parseInt(btn.getAttribute('data-price'), 10);
      
      const existing = cart.find(item => item.name === name);
      if (existing) {
        existing.quantity += 1;
      } else {
        cart.push({ name, price, quantity: 1 });
      }

      saveCart();
      updateCartUI();
      showToast(`Added ${name} to order!`);
    });

    sendOrderBtn.addEventListener('click', () => {
      if (cart.length === 0) return;

      let msg = `*De Little Venice - New Order*\n`;
      msg += `----------------------------------\n`;
      let total = 0;
      cart.forEach((item) => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        msg += `• ${item.quantity}x ${item.name} - ₹${itemTotal}\n`;
      });
      msg += `----------------------------------\n`;
      msg += `*Total: ₹${total}*\n\n`;

      const instructions = instructionsInput.value.trim();
      if (instructions) {
        msg += `*Special Instructions:* ${instructions}\n\n`;
      }

      msg += `Please confirm my order. Thank you!`;
      
      const whatsappUrl = `https://wa.me/919687403000?text=${encodeURIComponent(msg)}`;
      window.open(whatsappUrl, '_blank');
      
      cart = [];
      saveCart();
      updateCartUI();
      toggleCartModal(false);
    });

    updateCartUI();
  };

  // Table reservation modal setup
  const initBookingModal = () => {
    const bookingModal = document.createElement('div');
    bookingModal.id = 'bookingModal';
    bookingModal.className = 'custom-modal';
    bookingModal.innerHTML = `
      <div class="modal-backdrop"></div>
      <div class="modal-container">
        <div class="modal-header">
          <h2>Book a Table</h2>
          <button type="button" class="btn-close-modal" aria-label="Close booking">&times;</button>
        </div>
        <div class="modal-body">
          <form id="bookingForm" class="booking-form">
            <div class="form-group">
              <label for="bookName">Your Name</label>
              <input type="text" id="bookName" required placeholder="Enter your full name">
            </div>
            <div class="form-group">
              <label for="bookPhone">Phone Number</label>
              <input type="tel" id="bookPhone" required placeholder="Enter your phone number">
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="bookDate">Date</label>
                <input type="date" id="bookDate" required>
              </div>
              <div class="form-group">
                <label for="bookTime">Time Slot</label>
                <select id="bookTime" required>
                  <option value="" disabled selected>Select slot</option>
                  <optgroup label="Lunch Slots">
                    <option value="11:30 AM">11:30 AM</option>
                    <option value="12:00 PM">12:00 PM</option>
                    <option value="01:00 PM">01:00 PM</option>
                    <option value="02:00 PM">02:00 PM</option>
                  </optgroup>
                  <optgroup label="Dinner Slots">
                    <option value="06:30 PM">06:30 PM</option>
                    <option value="07:00 PM">07:00 PM</option>
                    <option value="08:00 PM">08:00 PM</option>
                    <option value="09:00 PM">09:00 PM</option>
                    <option value="10:00 PM">10:00 PM</option>
                  </optgroup>
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="bookGuests">Number of Guests</label>
                <input type="number" id="bookGuests" required min="1" max="100" value="2">
              </div>
              <div class="form-group">
                <label for="bookPreference">Seating Preference</label>
                <select id="bookPreference" required>
                  <option value="Standard Dining">Standard Dining</option>
                  <option value="Rooftop Lounge">Rooftop Lounge</option>
                  <option value="Banquet Event Hall">Banquet Event Hall</option>
                </select>
              </div>
            </div>
            <button type="submit" class="btn btn-primary form-submit-btn">Request Reservation via WhatsApp</button>
          </form>
        </div>
      </div>
    `;
    document.body.appendChild(bookingModal);

    const closeBtn = bookingModal.querySelector('.btn-close-modal');
    const backdrop = bookingModal.querySelector('.modal-backdrop');
    const form = bookingModal.querySelector('#bookingForm');

    const toggleBookingModal = (show) => {
      bookingModal.classList.toggle('open', show);
      document.body.classList.toggle('modal-open', show);
    };

    document.body.addEventListener('click', (e) => {
      const trigger = e.target.closest('.btn-book-table');
      if (!trigger) return;
      e.preventDefault();
      
      const today = new Date().toISOString().split('T')[0];
      bookingModal.querySelector('#bookDate').min = today;
      bookingModal.querySelector('#bookDate').value = today;

      toggleBookingModal(true);
    });

    closeBtn.addEventListener('click', () => toggleBookingModal(false));
    backdrop.addEventListener('click', () => toggleBookingModal(false));

    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const name = form.querySelector('#bookName').value.trim();
      const phone = form.querySelector('#bookPhone').value.trim();
      const date = form.querySelector('#bookDate').value;
      const time = form.querySelector('#bookTime').value;
      const guests = form.querySelector('#bookGuests').value;
      const preference = form.querySelector('#bookPreference').value;

      let msg = `*De Little Venice - Table Reservation Request*\n`;
      msg += `----------------------------------\n`;
      msg += `*Name:* ${name}\n`;
      msg += `*Phone:* ${phone}\n`;
      msg += `*Date:* ${date}\n`;
      msg += `*Time:* ${time}\n`;
      msg += `*Guests:* ${guests} People\n`;
      msg += `*Preference:* ${preference}\n`;
      msg += `----------------------------------\n`;
      msg += `Please confirm my reservation. Thank you!`;

      const whatsappUrl = `https://wa.me/919687403000?text=${encodeURIComponent(msg)}`;
      window.open(whatsappUrl, '_blank');

      form.reset();
      toggleBookingModal(false);
    });
  };

  // Create and manage the fullscreen gallery lightbox, including keyboard and arrow navigation.
  const initGalleryLightbox = () => {
    if (!galleryImages.length) {
      return;
    }

    const lightbox = document.createElement('div');
    lightbox.id = 'gallery-lightbox';
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('aria-label', 'Gallery image viewer');
    lightbox.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:5000',
      'display:grid',
      'place-items:center',
      'background:rgba(17,10,12,0.92)',
      'opacity:0',
      'visibility:hidden',
      'pointer-events:none',
      'transition:opacity 0.28s ease, visibility 0.28s ease'
    ].join(';');

    const lightboxInner = document.createElement('div');
    lightboxInner.style.cssText = 'position:relative; width:min(92vw, 72rem); max-height:86vh; display:grid; place-items:center; gap:1rem; padding:1rem;';

    const lightboxImage = document.createElement('img');
    lightboxImage.alt = '';
    lightboxImage.style.cssText = 'max-width:100%; max-height:78vh; object-fit:contain; border-radius:1rem; box-shadow:0 22px 60px rgba(0,0,0,0.42);';

    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', 'Close gallery viewer');
    closeButton.textContent = '×';
    closeButton.style.cssText = [
      'position:absolute',
      'top:0',
      'right:0',
      'width:2.8rem',
      'height:2.8rem',
      'border:none',
      'border-radius:999px',
      'background:rgba(255,248,240,0.95)',
      'color:#6b1e2a',
      'font-size:1.7rem',
      'line-height:1',
      'cursor:pointer',
      'box-shadow:0 12px 28px rgba(0,0,0,0.22)'
    ].join(';');

    const navButtonBase = [
      'position:absolute',
      'top:50%',
      'transform:translateY(-50%)',
      'width:3rem',
      'height:3rem',
      'border:none',
      'border-radius:999px',
      'background:rgba(255,248,240,0.92)',
      'color:#6b1e2a',
      'font-size:1.8rem',
      'line-height:1',
      'cursor:pointer',
      'box-shadow:0 12px 28px rgba(0,0,0,0.22)'
    ].join(';');

    const prevButton = document.createElement('button');
    prevButton.type = 'button';
    prevButton.setAttribute('aria-label', 'Previous image');
    prevButton.textContent = '‹';
    prevButton.style.cssText = `${navButtonBase}; left:0.25rem;`;

    const nextButton = document.createElement('button');
    nextButton.type = 'button';
    nextButton.setAttribute('aria-label', 'Next image');
    nextButton.textContent = '›';
    nextButton.style.cssText = `${navButtonBase}; right:0.25rem;`;

    const caption = document.createElement('p');
    caption.style.cssText = 'margin:0; color:#fff8f0; font-size:0.98rem; text-align:center; max-width:70ch;';

    lightboxInner.append(closeButton, prevButton, lightboxImage, nextButton, caption);
    lightbox.appendChild(lightboxInner);
    document.body.appendChild(lightbox);

    const setBodyScrollLock = (locked) => {
      document.body.style.overflow = locked ? 'hidden' : '';
      document.documentElement.style.overflow = locked ? 'hidden' : '';
    };

    const getVisibleImages = () => {
      return galleryImages.filter((img) => {
        const item = img.closest('.gallery-item');
        return item && !item.classList.contains('hidden');
      });
    };

    const renderLightboxImage = () => {
      const visibleList = getVisibleImages();
      const image = visibleList[lightboxState.index];
      if (!image) {
        return;
      }
      lightboxImage.src = image.src;
      lightboxImage.alt = image.alt || 'Gallery image';
      caption.textContent = image.alt || `Gallery image ${lightboxState.index + 1}`;
    };

    const openLightbox = (index) => {
      const visibleList = getVisibleImages();
      if (!visibleList.length) return;
      lightboxState.index = (index + visibleList.length) % visibleList.length;
      renderLightboxImage();
      lightboxState.isOpen = true;
      lightbox.style.visibility = 'visible';
      lightbox.style.pointerEvents = 'auto';
      requestAnimationFrame(() => {
        lightbox.style.opacity = '1';
      });
      setBodyScrollLock(true);
    };

    const closeLightbox = () => {
      lightboxState.isOpen = false;
      lightbox.style.opacity = '0';
      lightbox.style.pointerEvents = 'none';
      window.setTimeout(() => {
        if (!lightboxState.isOpen) {
          lightbox.style.visibility = 'hidden';
        }
      }, 280);
      setBodyScrollLock(false);
    };

    const navigateLightbox = (direction) => {
      const visibleList = getVisibleImages();
      if (!visibleList.length) {
        return;
      }
      lightboxState.index = (lightboxState.index + direction + visibleList.length) % visibleList.length;
      renderLightboxImage();
    };

    galleryImages.forEach((image) => {
      image.style.cursor = 'zoom-in';
      image.addEventListener('click', () => {
        const visibleList = getVisibleImages();
        const indexInVisible = visibleList.indexOf(image);
        if (indexInVisible !== -1) {
          openLightbox(indexInVisible);
        }
      });
    });

    closeButton.addEventListener('click', closeLightbox);
    prevButton.addEventListener('click', () => navigateLightbox(-1));
    nextButton.addEventListener('click', () => navigateLightbox(1));

    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) {
        closeLightbox();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (!lightboxState.isOpen) {
        return;
      }

      if (event.key === 'Escape') {
        closeLightbox();
      } else if (event.key === 'ArrowLeft') {
        navigateLightbox(-1);
      } else if (event.key === 'ArrowRight') {
        navigateLightbox(1);
      }
    });
  };

  // Build a simple testimonial carousel for the reviews section with autoplay and manual controls.
  const initReviewCarousel = () => {
    if (!reviewGrid || reviewCards.length === 0) {
      return;
    }

    const carousel = reviewGrid;
    const cardCount = reviewCards.length;
    const controls = document.createElement('div');
    controls.className = 'review-carousel-controls';

    const prevButton = document.createElement('button');
    prevButton.type = 'button';
    prevButton.setAttribute('aria-label', 'Previous review');
    prevButton.textContent = '‹';
    prevButton.className = 'carousel-nav-btn';

    const nextButton = document.createElement('button');
    nextButton.type = 'button';
    nextButton.setAttribute('aria-label', 'Next review');
    nextButton.textContent = '›';
    nextButton.className = 'carousel-nav-btn';

    const dots = document.createElement('div');
    dots.className = 'carousel-dots';

    carousel.style.position = 'relative';
    carousel.style.display = 'block';
    carousel.style.minHeight = `${Math.max(...reviewCards.map((card) => card.offsetHeight || 0)) + 24}px`;

    reviewCards.forEach((card, index) => {
      card.style.position = 'absolute';
      card.style.inset = '0';
      card.style.width = '100%';
      card.style.opacity = index === 0 ? '1' : '0';
      card.style.transform = index === 0 ? 'translateX(0)' : 'translateX(24px)';
      card.style.transition = 'opacity 0.45s ease, transform 0.45s ease';
      card.style.pointerEvents = index === 0 ? 'auto' : 'none';
      card.setAttribute('aria-hidden', String(index !== 0));
    });

    const updateDots = () => {
      dots.querySelectorAll('button').forEach((dot, index) => {
        const isActive = index === reviewState.activeIndex;
        dot.classList.toggle('active', isActive);
        dot.setAttribute('aria-pressed', String(isActive));
      });
    };

    const createDot = (index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'carousel-dot';
      dot.setAttribute('aria-label', `Show review ${index + 1}`);
      dot.setAttribute('aria-pressed', String(index === 0));
      dot.addEventListener('click', () => showReview(index));
      return dot;
    };

    const showReview = (nextIndex) => {
      const previousIndex = reviewState.activeIndex;
      reviewState.activeIndex = (nextIndex + cardCount) % cardCount;

      reviewCards.forEach((card, index) => {
        const isActive = index === reviewState.activeIndex;
        card.style.opacity = isActive ? '1' : '0';
        card.style.transform = isActive ? 'translateX(0)' : 'translateX(24px)';
        card.style.pointerEvents = isActive ? 'auto' : 'none';
        card.setAttribute('aria-hidden', String(!isActive));
      });

      const activeCard = reviewCards[reviewState.activeIndex];
      const outgoingCard = reviewCards[previousIndex];
      if (activeCard && outgoingCard && activeCard !== outgoingCard) {
        outgoingCard.style.transform = 'translateX(-24px)';
      }

      updateDots();
    };

    reviewCards.forEach((_, index) => {
      dots.appendChild(createDot(index));
    });

    prevButton.addEventListener('click', () => showReview(reviewState.activeIndex - 1));
    nextButton.addEventListener('click', () => showReview(reviewState.activeIndex + 1));

    controls.append(prevButton, dots, nextButton);
    carousel.insertAdjacentElement('afterend', controls);

    const startAutoplay = () => {
      stopAutoplay();
      reviewState.timerId = window.setInterval(() => {
        showReview(reviewState.activeIndex + 1);
      }, 2000);
    };

    const stopAutoplay = () => {
      if (reviewState.timerId) {
        window.clearInterval(reviewState.timerId);
        reviewState.timerId = null;
      }
    };

    carousel.addEventListener('mouseenter', stopAutoplay);
    carousel.addEventListener('mouseleave', startAutoplay);
    controls.addEventListener('mouseenter', stopAutoplay);
    controls.addEventListener('mouseleave', startAutoplay);

    window.addEventListener('resize', () => {
      carousel.style.minHeight = `${Math.max(...reviewCards.map((card) => card.offsetHeight || 0)) + 24}px`;
    }, { passive: true });

    updateDots();
    showReview(0);
    startAutoplay();
  };

  // Add a floating back-to-top button that appears after a short scroll threshold.
  const initBackToTop = () => {
    const backToTop = document.createElement('button');
    backToTop.id = 'backToTop';
    backToTop.type = 'button';
    backToTop.setAttribute('aria-label', 'Back to top');
    backToTop.textContent = '↑';
    document.body.appendChild(backToTop);

    const updateVisibility = () => {
      const shouldShow = window.scrollY > 400;
      backToTop.classList.toggle('visible', shouldShow);
    };

    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    window.addEventListener('scroll', updateVisibility, { passive: true });
    updateVisibility();
  };

  // Handle gallery filter buttons and grid item transitions
  const initGalleryFilters = () => {
    const filterButtons = Array.from(document.querySelectorAll('.gallery-filter-btn'));
    const galleryItems = Array.from(document.querySelectorAll('.gallery-item'));

    if (!filterButtons.length || !galleryItems.length) {
      return;
    }

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        // Toggle active button
        filterButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');

        const filterValue = btn.getAttribute('data-filter');

        if (filterValue === 'all') {
          // Show only the first 6 images in "All Photos" tab
          let shownCount = 0;
          galleryItems.forEach((item) => {
            if (shownCount < 6) {
              item.classList.remove('hidden');
              shownCount++;
            } else {
              item.classList.add('hidden');
            }
          });
        } else {
          // Show all images matching the selected category
          galleryItems.forEach((item) => {
            const category = item.getAttribute('data-category');
            if (category === filterValue) {
              item.classList.remove('hidden');
            } else {
              item.classList.add('hidden');
            }
          });
        }
      });
    });

    // Run active filter on startup to enforce initial limit of 6 photos under 'All'
    const activeBtn = filterButtons.find(btn => btn.classList.contains('active')) || filterButtons[0];
    if (activeBtn) {
      activeBtn.click();
    }
  };

  // Keep scroll-linked UI state synchronized on startup and during scrolling.
  const initScrollListeners = () => {
    const onScroll = () => {
      updateStickyNavbar();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    updateStickyNavbar();
  };

  initMobileNavigation();
  initScrollListeners();
  initSmoothScrollNavigation();
  initMenuFiltering();
  initMenuAddToCart();
  initMenuSearch();
  initScrollReveal();
  initHeroSlideshow();
  initGalleryLightbox();
  initGalleryFilters();
  initStarRatings();
  initReviewCarousel();
  initCartSystem();
  initBookingModal();
  initBackToTop();
  updateStickyNavbar();

  // Ensure the menu and mobile nav respond correctly to the initial viewport state and resizing.
  const handleViewportChange = () => {
    updateStickyNavbar();
    if (window.innerWidth < MOBILE_BREAKPOINT) {
      setMobileNavState(false);
    } else {
      setMobileNavState(true);
    }
  };

  window.addEventListener('load', handleViewportChange);
  window.addEventListener('resize', handleViewportChange, { passive: true });
});