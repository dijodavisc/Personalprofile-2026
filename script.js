(() => {
    const THEME_KEY = 'dijo-glass-theme';
    const SOUND_KEY = 'dijo-bubble-sound-preset';
    const root = document.documentElement;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const SOUND_PRESETS = {
        droplet: { label: 'Droplet', name: 'Aqua Droplet' },
        tink: { label: 'Tink', name: 'macOS Glass Tink' },
        pop: { label: 'Pop', name: 'Trackpad Pop' },
        chime: { label: 'Chime', name: 'Glass Marimba' },
        tick: { label: 'Tick', name: 'Haptic Dial Tick' },
        off: { label: 'Muted', name: 'Mute Sound' }
    };

    const safeGet = (key, fallback) => {
        try {
            return localStorage.getItem(key) || fallback;
        } catch {
            return fallback;
        }
    };

    const safeSet = (key, val) => {
        try {
            localStorage.setItem(key, val);
        } catch {
            // Ignore storage restrictions
        }
    };

    const applyTheme = (theme) => {
        const normalized = theme === 'light' ? 'light' : 'dark';
        root.setAttribute('data-theme', normalized);
        const toggleBtn = document.getElementById('themeToggle');
        if (toggleBtn) {
            const nextTheme = normalized === 'dark' ? 'light' : 'dark';
            toggleBtn.setAttribute('aria-pressed', String(normalized === 'light'));
            toggleBtn.setAttribute('aria-label', `Switch to ${nextTheme} glass theme`);
            toggleBtn.setAttribute('title', `Switch to ${nextTheme} glass theme`);
        }
    };

    applyTheme(safeGet(THEME_KEY, 'dark'));

    document.addEventListener('DOMContentLoaded', () => {
        // 1. Dark / Light macOS Glass Theme Toggle
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            applyTheme(root.getAttribute('data-theme') || 'dark');
            themeToggle.addEventListener('click', () => {
                const current = root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
                const next = current === 'dark' ? 'light' : 'dark';
                applyTheme(next);
                safeSet(THEME_KEY, next);
            });
        }

        // 2. macOS Sound Effects Engine (5 Alternate Presets + Mute)
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        let audioCtx = null;
        let lastSoundTime = 0;

        const savedPreset = safeGet(SOUND_KEY, 'droplet');
        let activePreset = Object.prototype.hasOwnProperty.call(SOUND_PRESETS, savedPreset)
            ? savedPreset
            : 'droplet';

        const soundTrigger = document.getElementById('soundMenuBtn');
        const soundMenu = document.getElementById('soundMenu');
        const soundOptions = Array.from(document.querySelectorAll('.sound-option[data-preset]'));

        const syncSoundUI = () => {
            const presetMeta = SOUND_PRESETS[activePreset] || SOUND_PRESETS.droplet;
            if (soundTrigger) {
                soundTrigger.setAttribute('data-sound', activePreset === 'off' ? 'off' : 'on');
                soundTrigger.setAttribute('aria-label', `Bubble sound effect: ${presetMeta.name}`);
                soundTrigger.setAttribute('title', `Bubble sound: ${presetMeta.name}`);
            }
            soundOptions.forEach((opt) => {
                const isSelected = opt.getAttribute('data-preset') === activePreset;
                opt.classList.toggle('active', isSelected);
                opt.setAttribute('aria-checked', String(isSelected));
            });
        };
        syncSoundUI();

        const ensureAudioCtx = () => {
            if (!AudioCtx || activePreset === 'off') return null;
            if (!audioCtx) {
                audioCtx = new AudioCtx();
            }
            if (audioCtx.state === 'suspended') {
                audioCtx.resume().catch(() => {});
            }
            return audioCtx;
        };

        const scheduleTone = (ctx, {
            type = 'sine',
            freqStart,
            freqEnd,
            duration,
            peakGain,
            attack = 0.008,
            delay = 0,
            filterFreq = 0,
            filterQ = 1
        }) => {
            const t0 = ctx.currentTime + delay;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freqStart, t0);
            if (freqEnd && freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + duration * 0.85);
            }

            gain.gain.setValueAtTime(0.0001, t0);
            gain.gain.linearRampToValueAtTime(peakGain, t0 + attack);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

            if (filterFreq > 0) {
                const filter = ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.setValueAtTime(filterFreq, t0);
                filter.Q.setValueAtTime(filterQ, t0);
                osc.connect(filter);
                filter.connect(gain);
            } else {
                osc.connect(gain);
            }

            gain.connect(ctx.destination);
            osc.start(t0);
            osc.stop(t0 + duration + 0.015);
        };

        // Pentatonic scale steps across the 6 page bubbles
        const SCALE_STEPS = [1, 1.122, 1.26, 1.498, 1.682, 2.0];

        const playPresetSound = (bubbleIndex = 0, forceUnlock = false) => {
            if (activePreset === 'off') return;
            const nowMs = performance.now();
            if (!forceUnlock && nowMs - lastSoundTime < 110) return;

            const ctx = forceUnlock ? ensureAudioCtx() : audioCtx;
            if (!ctx || ctx.state !== 'running') return;

            lastSoundTime = nowMs;
            const step = SCALE_STEPS[Math.max(0, Math.min(bubbleIndex, SCALE_STEPS.length - 1))];

            switch (activePreset) {
                case 'droplet': {
                    // Resonant water-droplet upward plink + subtle bubble overtone
                    const base = 460 * step;
                    scheduleTone(ctx, {
                        type: 'sine',
                        freqStart: base * 0.68,
                        freqEnd: base * 1.65,
                        duration: 0.09,
                        peakGain: 0.16,
                        attack: 0.006,
                        filterFreq: base * 1.2,
                        filterQ: 2.2
                    });
                    scheduleTone(ctx, {
                        type: 'sine',
                        freqStart: base * 1.5,
                        freqEnd: base * 2.1,
                        duration: 0.065,
                        peakGain: 0.06,
                        attack: 0.004,
                        delay: 0.014
                    });
                    break;
                }
                case 'tink': {
                    // Crisp crystalline macOS "Tink" glass tap
                    const base = 1046.5 * (0.9 + step * 0.12);
                    scheduleTone(ctx, {
                        type: 'sine',
                        freqStart: base,
                        freqEnd: base * 1.01,
                        duration: 0.13,
                        peakGain: 0.13,
                        attack: 0.003
                    });
                    scheduleTone(ctx, {
                        type: 'sine',
                        freqStart: base * 1.5,
                        freqEnd: base * 1.5,
                        duration: 0.09,
                        peakGain: 0.055,
                        attack: 0.003
                    });
                    break;
                }
                case 'pop': {
                    // Tactile Apple Trackpad / macOS Pop detent
                    const base = 240 * (0.85 + step * 0.15);
                    scheduleTone(ctx, {
                        type: 'sine',
                        freqStart: base * 0.72,
                        freqEnd: base * 2.1,
                        duration: 0.045,
                        peakGain: 0.2,
                        attack: 0.002
                    });
                    scheduleTone(ctx, {
                        type: 'triangle',
                        freqStart: base * 2.4,
                        freqEnd: base * 1.1,
                        duration: 0.03,
                        peakGain: 0.08,
                        attack: 0.002
                    });
                    break;
                }
                case 'chime': {
                    // Warm Glass Marimba two-note interval
                    const base = 392 * step;
                    scheduleTone(ctx, {
                        type: 'triangle',
                        freqStart: base,
                        freqEnd: base,
                        duration: 0.16,
                        peakGain: 0.12,
                        attack: 0.006,
                        filterFreq: base * 2.2,
                        filterQ: 1.2
                    });
                    scheduleTone(ctx, {
                        type: 'sine',
                        freqStart: base * 1.5,
                        freqEnd: base * 1.5,
                        duration: 0.14,
                        peakGain: 0.07,
                        attack: 0.008,
                        delay: 0.025
                    });
                    break;
                }
                case 'tick': {
                    // Precision Haptic Dial Micro-Tick
                    const base = 760 + bubbleIndex * 55;
                    scheduleTone(ctx, {
                        type: 'triangle',
                        freqStart: base * 1.6,
                        freqEnd: base * 0.55,
                        duration: 0.024,
                        peakGain: 0.16,
                        attack: 0.001
                    });
                    break;
                }
                default:
                    break;
            }
        };

        // Unlock Web Audio on trusted user gestures (note: Chrome requires click/pointer/key)
        const unlockAudio = () => {
            if (activePreset !== 'off') ensureAudioCtx();
        };
        ['pointerdown', 'keydown', 'touchstart'].forEach((evt) => {
            window.addEventListener(evt, unlockAudio, { once: true, passive: true });
        });

        const closeSoundMenu = () => {
            if (!soundMenu || !soundTrigger) return;
            soundMenu.classList.remove('open');
            soundTrigger.setAttribute('aria-expanded', 'false');
        };

        if (soundTrigger && soundMenu) {
            soundTrigger.addEventListener('click', (e) => {
                e.stopPropagation();
                ensureAudioCtx();
                const isOpen = soundMenu.classList.toggle('open');
                soundTrigger.setAttribute('aria-expanded', String(isOpen));
            });

            soundOptions.forEach((opt) => {
                opt.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const chosen = opt.getAttribute('data-preset') || 'droplet';
                    activePreset = chosen;
                    safeSet(SOUND_KEY, activePreset);
                    syncSoundUI();
                    if (activePreset !== 'off') {
                        ensureAudioCtx();
                        playPresetSound(2, true);
                    }
                    closeSoundMenu();
                });
            });

            document.addEventListener('click', (e) => {
                if (soundMenu.classList.contains('open') &&
                    !soundMenu.contains(e.target) &&
                    !soundTrigger.contains(e.target)) {
                    closeSoundMenu();
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    closeSoundMenu();
                }
            });
        }

        // 3. Mobile Navigation Menu Toggle
        const hamburger = document.getElementById('hamburgerBtn');
        const navLinks = document.getElementById('navLinks');

        const closeMobileMenu = () => {
            if (!hamburger || !navLinks) return;
            hamburger.classList.remove('active');
            navLinks.classList.remove('active');
            hamburger.setAttribute('aria-expanded', 'false');
        };

        if (hamburger && navLinks) {
            hamburger.addEventListener('click', (e) => {
                e.stopPropagation();
                closeSoundMenu();
                const isOpen = navLinks.classList.toggle('active');
                hamburger.classList.toggle('active', isOpen);
                hamburger.setAttribute('aria-expanded', String(isOpen));
            });

            navLinks.querySelectorAll('a').forEach((link) => {
                link.addEventListener('click', closeMobileMenu);
            });

            document.addEventListener('click', (e) => {
                if (navLinks.classList.contains('active') &&
                    !navLinks.contains(e.target) &&
                    !hamburger.contains(e.target)) {
                    closeMobileMenu();
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    closeMobileMenu();
                }
            });
        }

        // Exact cubic-bezier(0.22, 1, 0.36, 1) macOS deceleration solver
        const cubicBezier = (x1, y1, x2, y2) => {
            const sampleCurveX = (t) => ((1 - 3 * x2 + 3 * x1) * t + (3 * x2 - 6 * x1)) * t * t + 3 * x1 * t;
            const sampleCurveY = (t) => ((1 - 3 * y2 + 3 * y1) * t + (3 * y2 - 6 * y1)) * t * t + 3 * y1 * t;
            const sampleDerivX = (t) => (3 * (1 - 3 * x2 + 3 * x1) * t + 2 * (3 * x2 - 6 * x1)) * t + 3 * x1;

            return (x) => {
                if (x <= 0) return 0;
                if (x >= 1) return 1;
                let t = x;
                for (let i = 0; i < 6; i++) {
                    const err = sampleCurveX(t) - x;
                    if (Math.abs(err) < 1e-5) break;
                    const d = sampleDerivX(t);
                    if (Math.abs(d) < 1e-6) break;
                    t -= err / d;
                }
                return sampleCurveY(Math.min(1, Math.max(0, t)));
            };
        };
        const macEase = cubicBezier(0.22, 1, 0.36, 1);

        // 4. macOS-Style Smooth Anchor Scrolling (cubic-bezier deceleration + user-interrupt safe)
        let scrollAnimFrame = null;
        const cancelScrollAnim = () => {
            if (scrollAnimFrame !== null) {
                window.cancelAnimationFrame(scrollAnimFrame);
                scrollAnimFrame = null;
            }
        };
        ['wheel', 'touchstart', 'keydown'].forEach((evt) => {
            window.addEventListener(evt, cancelScrollAnim, { passive: true });
        });

        const scrollToTarget = (selector) => {
            if (!selector || selector === '#') return;
            const target = document.querySelector(selector);
            if (!target) return;

            const navOffset = target.id === 'hero' ? 0 : 90;
            const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
            const targetY = Math.min(maxScroll, Math.max(0, target.getBoundingClientRect().top + window.scrollY - navOffset));

            if (reducedMotion) {
                window.scrollTo(0, targetY);
            } else {
                cancelScrollAnim();
                const startY = window.scrollY;
                const delta = targetY - startY;
                const distance = Math.abs(delta);
                if (distance < 2) return;

                const duration = Math.min(880, Math.max(480, 440 + distance * 0.22));
                const startTime = performance.now();

                const step = (now) => {
                    const elapsed = now - startTime;
                    const progress = Math.min(1, elapsed / duration);
                    window.scrollTo(0, startY + delta * macEase(progress));
                    if (progress < 1) {
                        scrollAnimFrame = window.requestAnimationFrame(step);
                    } else {
                        scrollAnimFrame = null;
                    }
                };
                scrollAnimFrame = window.requestAnimationFrame(step);
            }

            if (history.replaceState) {
                history.replaceState(null, '', selector);
            }
        };

        document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
            anchor.addEventListener('click', (e) => {
                const href = anchor.getAttribute('href');
                if (!href || href === '#') return;
                if (!document.querySelector(href)) return;
                e.preventDefault();
                scrollToTarget(href);
            });
        });

        // 5. Scroll-Spy Highlighting for Top Nav, Mobile Title & 6 Left-Side Dots
        const spySections = Array.from(document.querySelectorAll('[data-spy]'));
        const spyNavLinks = Array.from(document.querySelectorAll('.nav-links a[data-nav]'));
        const bubbles = Array.from(document.querySelectorAll('.water-bubble[data-bubble]'));
        const mobileTitleEl = document.getElementById('mobileSectionTitle');

        let activeSectionId = spySections.length ? spySections[0].id : null;
        let isInitialSync = true;
        let titleSwapTimer = null;

        const updateMobileTitle = (nextTitle, animate) => {
            if (!mobileTitleEl || !nextTitle || mobileTitleEl.textContent === nextTitle) return;
            if (titleSwapTimer) {
                window.clearTimeout(titleSwapTimer);
                titleSwapTimer = null;
            }
            if (!animate || reducedMotion) {
                mobileTitleEl.textContent = nextTitle;
                mobileTitleEl.classList.remove('is-updating');
                return;
            }
            mobileTitleEl.classList.add('is-updating');
            titleSwapTimer = window.setTimeout(() => {
                mobileTitleEl.textContent = nextTitle;
                mobileTitleEl.classList.remove('is-updating');
                titleSwapTimer = null;
            }, 130);
        };

        bubbles.forEach((bubble, index) => {
            bubble.addEventListener('click', () => {
                const targetId = bubble.getAttribute('data-bubble');
                playPresetSound(index, true);
                if (targetId) {
                    scrollToTarget(`#${targetId}`);
                }
            });
        });

        if (spySections.length) {
            const setActiveHighlights = (sectionEl, shouldPlaySound) => {
                if (!sectionEl) return;
                const sectionId = sectionEl.id;
                const navTarget = sectionEl.getAttribute('data-nav-target') || sectionId;
                const sectionTitle = sectionEl.getAttribute('data-title');

                spyNavLinks.forEach((link) => {
                    link.classList.toggle('active', link.getAttribute('data-nav') === navTarget);
                });

                updateMobileTitle(sectionTitle, !isInitialSync);

                let activeBubbleIndex = -1;
                bubbles.forEach((bubble, idx) => {
                    const match = bubble.getAttribute('data-bubble') === sectionId;
                    bubble.classList.toggle('active', match);
                    bubble.setAttribute('aria-current', match ? 'true' : 'false');
                    if (match) activeBubbleIndex = idx;
                });

                if (shouldPlaySound && sectionId !== activeSectionId && activeBubbleIndex >= 0) {
                    playPresetSound(activeBubbleIndex, false);
                }
                activeSectionId = sectionId;
            };

            const updateScrollSpy = () => {
                const scrollPos = window.scrollY + window.innerHeight * 0.32;
                const nearBottom =
                    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 28;

                let currentSection = spySections[0];
                if (nearBottom) {
                    currentSection = spySections[spySections.length - 1];
                } else {
                    for (const section of spySections) {
                        const sectionTop = section.getBoundingClientRect().top + window.scrollY;
                        if (scrollPos >= sectionTop) {
                            currentSection = section;
                        }
                    }
                }

                setActiveHighlights(currentSection, !isInitialSync);
                isInitialSync = false;
            };

            let ticking = false;
            window.addEventListener(
                'scroll',
                () => {
                    if (!ticking) {
                        window.requestAnimationFrame(() => {
                            updateScrollSpy();
                            ticking = false;
                        });
                        ticking = true;
                    }
                },
                { passive: true }
            );

            updateScrollSpy();
        }

        // 6. IntersectionObserver Fade / Slide-Up Reveal Animations (with .reveal-init & 600ms fallback)
        const revealEls = Array.from(document.querySelectorAll('.reveal'));
        if (revealEls.length) {
            const showAllReveals = () => {
                revealEls.forEach((el) => {
                    el.classList.add('is-visible');
                    el.classList.remove('reveal-init');
                });
            };

            if (reducedMotion || !('IntersectionObserver' in window)) {
                showAllReveals();
            } else {
                revealEls.forEach((el) => {
                    if (!el.classList.contains('is-visible')) {
                        el.classList.add('reveal-init');
                    }
                });

                const observer = new IntersectionObserver(
                    (entries, obs) => {
                        entries.forEach((entry) => {
                            if (entry.isIntersecting) {
                                entry.target.classList.add('is-visible');
                                entry.target.classList.remove('reveal-init');
                                obs.unobserve(entry.target);
                            }
                        });
                    },
                    { threshold: 0.05, rootMargin: '0px 0px -30px 0px' }
                );
                revealEls.forEach((el) => {
                    if (!el.classList.contains('is-visible')) {
                        observer.observe(el);
                    }
                });

                // 600ms fallback timer guarantees no section ever stays hidden
                window.setTimeout(showAllReveals, 600);
            }
        }

        // 7. macOS Tech Stack Slideshow Window
        const slideshow = document.getElementById('techSlideshow');
        if (slideshow) {
            const slides = Array.from(slideshow.querySelectorAll('.tech-slide'));
            const tabs = Array.from(slideshow.querySelectorAll('.slide-tab'));
            const windowTitle = document.getElementById('slideshowTitle');
            const progressFill = document.getElementById('slideProgress');
            const prevBtn = document.getElementById('slidePrevBtn');
            const nextBtn = document.getElementById('slideNextBtn');
            const pauseBtn = document.getElementById('slidePauseBtn');

            let currentSlide = 0;
            let isPaused = reducedMotion;
            let slideTimer = null;

            const renderSlide = (index) => {
                if (!slides.length) return;
                currentSlide = (index + slides.length) % slides.length;

                slides.forEach((slide, i) => {
                    const isActive = i === currentSlide;
                    slide.classList.toggle('active', isActive);
                    slide.setAttribute('aria-hidden', String(!isActive));
                });

                tabs.forEach((tab, i) => {
                    const isActive = i === currentSlide;
                    tab.classList.toggle('active', isActive);
                    tab.setAttribute('aria-selected', String(isActive));
                });

                const activeEl = slides[currentSlide];
                if (windowTitle && activeEl) {
                    windowTitle.textContent = activeEl.getAttribute('data-window-title') || 'tech-stack.app';
                }
                if (progressFill) {
                    progressFill.style.width = `${((currentSlide + 1) / slides.length) * 100}%`;
                }
            };

            const restartAutoplay = () => {
                if (slideTimer) {
                    window.clearInterval(slideTimer);
                    slideTimer = null;
                }
                if (!isPaused && slides.length > 1) {
                    slideTimer = window.setInterval(() => {
                        renderSlide(currentSlide + 1);
                    }, 5200);
                }
            };

            const syncPauseButton = () => {
                if (!pauseBtn) return;
                const playIcon = pauseBtn.querySelector('.icon-play');
                const pauseIcon = pauseBtn.querySelector('.icon-pause');
                if (playIcon) playIcon.style.display = isPaused ? 'block' : 'none';
                if (pauseIcon) pauseIcon.style.display = isPaused ? 'none' : 'block';
                pauseBtn.setAttribute('aria-pressed', String(isPaused));
                pauseBtn.setAttribute('aria-label', isPaused ? 'Resume slideshow' : 'Pause slideshow');
                pauseBtn.setAttribute('title', isPaused ? 'Resume slideshow' : 'Pause slideshow');
            };

            if (prevBtn) {
                prevBtn.addEventListener('click', () => {
                    renderSlide(currentSlide - 1);
                    playPresetSound((currentSlide + 1) % 6, true);
                    restartAutoplay();
                });
            }

            if (nextBtn) {
                nextBtn.addEventListener('click', () => {
                    renderSlide(currentSlide + 1);
                    playPresetSound((currentSlide + 1) % 6, true);
                    restartAutoplay();
                });
            }

            if (pauseBtn) {
                pauseBtn.addEventListener('click', () => {
                    isPaused = !isPaused;
                    syncPauseButton();
                    restartAutoplay();
                });
            }

            tabs.forEach((tab, i) => {
                tab.addEventListener('click', () => {
                    renderSlide(i);
                    playPresetSound(i, true);
                    restartAutoplay();
                });
            });

            slideshow.addEventListener('mouseenter', () => {
                if (slideTimer) {
                    window.clearInterval(slideTimer);
                    slideTimer = null;
                }
            });
            slideshow.addEventListener('mouseleave', restartAutoplay);

            renderSlide(0);
            syncPauseButton();
            restartAutoplay();
        }

        // 8. Print / Save PDF Button (resume.html)
        const printBtn = document.getElementById('printResumeBtn');
        if (printBtn) {
            printBtn.addEventListener('click', () => {
                window.print();
            });
        }
    });
})();
