import styles from './home.module.css';
import {useEffect, useRef, useState} from "react";
import {Link} from "react-router-dom";
import DeliveryImg from '../../shared/assets/delivery.png';
import Categories from "../../components/categories/Categories";
import ProductCard from "../../components/product-card/ProductCard";
import DeliveryIcon from '../../shared/assets/why/delivery.png';
import ReliableIcon from '../../shared/assets/why/reliable.png';
import PricesIcon from '../../shared/assets/why/prices.png';
import {AnimatePresence, motion} from 'framer-motion';
import {useDispatch, useSelector} from "react-redux";
import {useQuery} from "@tanstack/react-query";
import Loading from "../../components/loading/Loading";
import * as api from "../../api";
import {FETCH_RECOMMENDATIONS} from "../../constants/actions/products";
import {getTrackerSessionId} from "../../utils/tracker";
import {
    formatRemainingTime,
    getFlashSaleEndMs,
    getSoonestFlashSaleEndMs,
    isFlashSaleExpired,
    useLiveClock,
} from "../../utils/flashCountdown";
import {
    formatKES,
    getDiscountPercent,
    getEffectivePrice,
    getOriginalPrice,
    getUnitSavings,
} from "../../utils/pricing";

const REAL_VIDEO_CLIPS = [
    {
        id: 'fresh-vegetables',
        chapter: '01',
        badge: '🥬 LIVE HARVEST FOOTAGE • LIMURU & KIAMBU FARMS',
        title: 'Handpicked Morning Greens & Crisp Highland Vegetables',
        subtitle: 'Organic Vegetable Quality Check',
        desc: 'Real live-action footage from our daily produce inspection — freshly harvested greens, bell peppers, and organic vegetables washed and packed into chilled dispatch crates.',
        localSrc: '/videos/fresh-vegetables.mp4',
        remoteSrc: 'https://assets.mixkit.co/videos/10420/10420-720.mp4',
        ctaLabel: 'Shop Fresh Vegetables',
        ctaLink: '/products?category=Fruits%20and%20Vegetables',
        metrics: ['Harvested at 5:30 AM', '100% Certified Organic', 'Chilled Crate Dispatch'],
    },
    {
        id: 'fresh-fruits',
        chapter: '02',
        badge: '🍊 PEAK RIPENESS CHECK • RIFT VALLEY & MT. KENYA',
        title: 'Sun-Ripened Citrus, Berries & Tropical Orchard Fruits',
        subtitle: 'Orchard Ripeness & Freshness Grading',
        desc: 'Every fruit batch is hand-selected at peak natural sweetness and inspected before entering our 20-minute Nairobi express delivery network.',
        localSrc: '/videos/fresh-fruits.mp4',
        remoteSrc: 'https://assets.mixkit.co/videos/10419/10419-720.mp4',
        ctaLabel: 'Explore Fresh Fruits',
        ctaLink: '/products?category=Fruits%20and%20Vegetables',
        metrics: ['Farm-Direct Orchards', 'Zero Artificial Wax', '20-Min Express Delivery'],
    },
    {
        id: 'supermarket-produce',
        chapter: '03',
        badge: '🛒 EXPRESS AISLE CURATION • NAIROBI DISPATCH HUB',
        title: 'Curated Supermarket Aisles & Verified Daily Discounts',
        subtitle: 'In-Store Aisle & Discount Verification',
        desc: 'Real-time shelf inspection across 50+ grocery essentials, dairy, and pantry staples with live flash discounts and instant stock lock at checkout.',
        localSrc: '/videos/supermarket-produce.mp4',
        remoteSrc: 'https://assets.mixkit.co/videos/49137/49137-720.mp4',
        ctaLabel: 'Browse Full Supermarket',
        ctaLink: '/products',
        metrics: ['50+ Curated Aisles', 'Up to 25% Flash Deals', 'Instant POS PDF Receipt'],
    },
];

const HOW_IT_WORKS = [
    {
        step: '01',
        icon: 'shopping_basket',
        title: 'Pick Fresh Aisles',
        desc: 'Browse highland greens, ripe fruits, dairy, prime meats, and pantry essentials sourced directly from verified Kenyan farms.',
    },
    {
        step: '02',
        icon: 'verified_user',
        title: 'Instant Checkout & Stock Lock',
        desc: 'Check out securely with real-time stock verification so your selected items are immediately reserved for your basket.',
    },
    {
        step: '03',
        icon: 'inventory_2',
        title: 'Quality-Checked & Packed',
        desc: 'Our dispatch hub inspects every item for peak freshness and packs chilled and dry groceries separately.',
    },
    {
        step: '04',
        icon: 'local_shipping',
        title: '20-Min Delivery & POS Receipt',
        desc: 'Track your rider live to your doorstep or Pickup Hub, and receive your downloadable POS PDF receipt upon delivery.',
    },
];

const TESTIMONIALS = [
    {
        name: 'Wanjiku M.',
        area: 'Kilimani, Nairobi',
        rating: 5,
        tag: 'Weekly Produce Buyer',
        quote: 'The sukuma wiki and Hass avocados arrived crisper than the morning market—literally 18 minutes after checkout, with a clean POS receipt in my email!',
    },
    {
        name: 'Brian O.',
        area: 'Westlands, Nairobi',
        rating: 5,
        tag: 'Pickup Station Regular',
        quote: 'I order on my way from work and grab my chilled groceries at the Westlands Pickup Hub for free. Live status notifications keep me posted every step.',
    },
    {
        name: 'Amina H.',
        area: 'Lavington, Nairobi',
        rating: 5,
        tag: 'Family Pantry Shopper',
        quote: 'Flash sales save our household thousands of shillings every month, and every seller rating is backed by verified delivered orders.',
    },
];

const FAQ_ITEMS = [
    {
        q: 'How fast is KijaniMart express doorstep delivery?',
        a: 'Orders placed within our active Nairobi coverage zones are handpicked, packed, and dispatched within minutes—arriving at your doorstep in under 20 minutes on average, with live step-by-step shipment tracking.',
    },
    {
        q: 'Can I collect my order from a Pickup Station instead?',
        a: 'Yes! At checkout you can choose any convenient KijaniMart Pickup Station across Nairobi for FREE collection. We notify you by email and in-app alert the moment your order is ready for pickup.',
    },
    {
        q: 'Do I get an official receipt for my grocery orders?',
        a: 'Every confirmed order includes a thermal POS-style PDF receipt complete with itemized prices, VAT breakdown, and order barcode. You can download it anytime from your Order Receipt page, and it is also attached automatically to your Delivered email.',
    },
    {
        q: 'How do you guarantee produce freshness?',
        a: 'All produce is harvested daily by verified farm partners and checked before dispatch. Every product page displays harvest dates, shelf life, storage tips, and verified buyer ratings.',
    },
    {
        q: 'How can local farms or grocery vendors sell on KijaniMart?',
        a: 'Open the Seller Portal, register your store details, and once an administrator approves your store you can list products, monitor earnings & ratings, and manage incoming orders from your dedicated seller dashboard.',
    },
    {
        q: 'What happens if an item goes out of stock while I am checking out?',
        a: 'KijaniMart uses real-time inventory checks and checkout holds to prevent overselling. If the last unit is claimed simultaneously, your checkout is protected and any duplicate payment is automatically refunded.',
    },
];

const getColsForViewport = (width) => {
    if (width <= 520) return 1;
    if (width <= 780) return 2;
    if (width <= 1080) return 3;
    if (width <= 1360) return 4;
    if (width <= 1620) return 5;
    return 6;
};

const useVisibleRowCols = () => {
    const [cols, setCols] = useState(() =>
        typeof window !== 'undefined' ? getColsForViewport(window.innerWidth) : 6
    );

    useEffect(() => {
        const handleResize = () => {
            setCols(getColsForViewport(window.innerWidth));
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    return cols;
};

const FullRowProductCarousel = ({products = [], addProductToCart, showReason = false}) => {
    const visibleCols = useVisibleRowCols();
    const total = products.length;
    const effectiveCols = Math.max(1, Math.min(total, visibleCols));
    const maxStartIdx = Math.max(0, total - effectiveCols);
    const hasOverflow = total > effectiveCols;

    const [startIdx, setStartIdx] = useState(0);

    useEffect(() => {
        setStartIdx((prev) => Math.min(prev, maxStartIdx));
    }, [maxStartIdx]);

    if (total === 0) return null;

    const handlePrev = () => {
        if (!hasOverflow) return;
        setStartIdx((prev) => (prev <= 0 ? maxStartIdx : prev - 1));
    };

    const handleNext = () => {
        if (!hasOverflow) return;
        setStartIdx((prev) => (prev >= maxStartIdx ? 0 : prev + 1));
    };

    return (
        <div className={styles['full-row-slider-shell']}>
            {hasOverflow && (
                <button
                    type="button"
                    className={`${styles['row-arrow-btn']} ${styles['row-arrow-left']}`}
                    onClick={handlePrev}
                    aria-label="Scroll products left"
                >
                    <span className="material-symbols-outlined">chevron_left</span>
                </button>
            )}

            <div
                className={styles['full-row-viewport']}
                style={{'--row-cols': effectiveCols}}
            >
                <div
                    className={styles['full-row-track']}
                    style={{'--slide-idx': startIdx}}
                >
                    {products.map((product, idx) => (
                        <div
                            key={product.product_id || idx}
                            className={styles['full-row-item']}
                        >
                            <ProductCard
                                product={product}
                                addProductToCart={addProductToCart}
                                showReason={showReason}
                            />
                        </div>
                    ))}
                </div>
            </div>

            {hasOverflow && (
                <button
                    type="button"
                    className={`${styles['row-arrow-btn']} ${styles['row-arrow-right']}`}
                    onClick={handleNext}
                    aria-label="Scroll products right"
                >
                    <span className="material-symbols-outlined">chevron_right</span>
                </button>
            )}
        </div>
    );
};

const Home = ({addProductToCart}) => {
    const dispatch = useDispatch();
    const user = useSelector((state) => state.authentication.user);
    const [openFaqIdx, setOpenFaqIdx] = useState(0);

    const guestSessionKey = getTrackerSessionId() || 'guest';
    const {data: products = [], isPending} = useQuery({
        queryKey: ['recommendations', user?._id ? `user_${user._id}` : `guest_${guestSessionKey}`],
        queryFn: async () => {
            const res = await api.getRecommendations();
            const data = res.data || [];
            dispatch({type: FETCH_RECOMMENDATIONS, data});
            return data;
        },
        staleTime: 30 * 1000,
    });

    const {data: flashSales = []} = useQuery({
        queryKey: ['flashSales'],
        queryFn: async () => {
            const res = await api.getFlashSaleProducts();
            return res.data || [];
        },
        staleTime: 2 * 60 * 1000,
    });

    const {data: latestProductsData} = useQuery({
        queryKey: ['homeNewestProducts'],
        queryFn: async () => {
            const res = await api.getProductsPerPage(1);
            return res.data?.products || [];
        },
        staleTime: 2 * 60 * 1000,
    });

    const {data: pickupStations = []} = useQuery({
        queryKey: ['homePickupStations'],
        queryFn: async () => {
            const res = await api.fetchPickupStations();
            return Array.isArray(res.data) ? res.data : [];
        },
        staleTime: 5 * 60 * 1000,
    });

    const {data: recentReviewsData} = useQuery({
        queryKey: ['homeRecentReviews'],
        queryFn: async () => {
            const res = await api.getRecentStoreReviews();
            return res.data || {reviews: [], stats: {}};
        },
        staleTime: 60 * 1000,
    });

    const backendReviews = Array.isArray(recentReviewsData?.reviews)
        ? recentReviewsData.reviews.map((r) => ({
              review_id: r.review_id,
              name: r.user_name || 'Verified Shopper',
              avatar: r.user_avatar || '',
              area: r.area || 'Nairobi, Kenya',
              rating: Number(r.rating || 5),
              tag: r.tag || 'Verified Delivered Order',
              quote: r.quote,
              product_id: r.product_id,
              product_name: r.product_name,
              product_image: r.product_image,
              verified_purchase: r.verified_purchase !== false,
              from_backend: true,
          }))
        : [];

    const allReviews =
        backendReviews.length >= 3
            ? backendReviews
            : [
                  ...backendReviews,
                  ...TESTIMONIALS.slice(0, Math.max(0, 3 - backendReviews.length)),
              ];

    const reviewStats = {
        avgRating: recentReviewsData?.stats?.avgRating || '4.9',
        totalReviews: recentReviewsData?.stats?.totalReviews || allReviews.length,
    };

    const [reviewStartIdx, setReviewStartIdx] = useState(0);
    const maxReviewStart = Math.max(0, allReviews.length - 3);
    const visibleReviews =
        allReviews.length > 3
            ? allReviews.slice(reviewStartIdx, reviewStartIdx + 3)
            : allReviews;

    const nowMs = useLiveClock(flashSales.length > 0);
    const activeFlashSales = flashSales.filter(
        (prod) => !isFlashSaleExpired(prod, nowMs) && getDiscountPercent(prod, nowMs) > 0
    );
    const displayedFlashSales = activeFlashSales.slice(0, 8);
    const flashLen = displayedFlashSales.length;

    const [flashSlideIdx, setFlashSlideIdx] = useState(0);
    const [flashSlideDirection, setFlashSlideDirection] = useState(1);
    const [flashSnapping, setFlashSnapping] = useState(false);
    const [flashPaused, setFlashPaused] = useState(false);
    const lastFlashSwitchRef = useRef(0);

    const canTriggerFlashSwitch = () => {
        const now = Date.now();
        if (now - lastFlashSwitchRef.current < 420) return false;
        lastFlashSwitchRef.current = now;
        return true;
    };

    useEffect(() => {
        if (flashLen <= 1 || flashPaused) return undefined;
        const timer = window.setTimeout(() => {
            lastFlashSwitchRef.current = Date.now();
            setFlashSlideDirection(1);
            setFlashSnapping(false);
            setFlashSlideIdx((prev) => (prev >= flashLen ? 1 : prev + 1));
        }, 4000);
        return () => window.clearTimeout(timer);
    }, [flashLen, flashPaused, flashSlideIdx]);

    // When the track finishes sliding to the cloned index `flashLen`, snap silently back to `0`
    useEffect(() => {
        if (flashLen <= 1 || flashSlideIdx !== flashLen) return undefined;
        const snapTimer = window.setTimeout(() => {
            setFlashSnapping(true);
            setFlashSlideIdx(0);
        }, 610);
        return () => window.clearTimeout(snapTimer);
    }, [flashSlideIdx, flashLen]);

    const safeSlideIdx = flashLen > 0 ? flashSlideIdx % flashLen : 0;
    const spotlightFlashProduct =
        flashLen > 0 ? displayedFlashSales[safeSlideIdx] : null;
    const flashTrackItems =
        flashLen > 1
            ? [...displayedFlashSales, ...displayedFlashSales]
            : displayedFlashSales;

    const handleSelectFlashSlide = (targetIdx) => {
        if (flashLen <= 1 || targetIdx === safeSlideIdx) return;
        if (!canTriggerFlashSwitch()) return;
        setFlashSlideDirection(targetIdx > safeSlideIdx ? 1 : -1);
        setFlashSnapping(false);
        setFlashSlideIdx(targetIdx);
    };

    const handlePrevFlashSlide = () => {
        if (flashLen <= 1 || !canTriggerFlashSwitch()) return;
        setFlashSlideDirection(-1);
        setFlashSnapping(false);
        setFlashSlideIdx((prev) => (prev <= 0 ? flashLen - 1 : prev - 1));
    };

    const handleNextFlashSlide = () => {
        if (flashLen <= 1 || !canTriggerFlashSwitch()) return;
        setFlashSlideDirection(1);
        setFlashSnapping(false);
        setFlashSlideIdx((prev) => (prev >= flashLen ? 1 : prev + 1));
    };

    const newestProducts = Array.isArray(latestProductsData) ? latestProductsData.slice(0, 12) : [];
    const activeStations = pickupStations.filter((st) => st.active !== false).slice(0, 4);
    const countdown = formatRemainingTime(
        getSoonestFlashSaleEndMs(displayedFlashSales, nowMs),
        nowMs
    );

    const videoRefs = useRef([]);
    const lastVideoSwitchRef = useRef(0);
    const [activeVideoIdx, setActiveVideoIdx] = useState(0);
    const [isVideoPlaying, setIsVideoPlaying] = useState(true);
    const [autoCycleVideos, setAutoCycleVideos] = useState(true);
    const [videoProgress, setVideoProgress] = useState(0);

    const activeVideoClip = REAL_VIDEO_CLIPS[activeVideoIdx] || REAL_VIDEO_CLIPS[0];

    const switchVideoScene = (nextIdx) => {
        const normalized = ((nextIdx % REAL_VIDEO_CLIPS.length) + REAL_VIDEO_CLIPS.length) % REAL_VIDEO_CLIPS.length;
        if (normalized === activeVideoIdx) return;
        const now = Date.now();
        if (now - lastVideoSwitchRef.current < 420) return;
        lastVideoSwitchRef.current = now;
        setVideoProgress(0);
        setActiveVideoIdx(normalized);
    };

    useEffect(() => {
        const activeEl = videoRefs.current[activeVideoIdx];
        if (activeEl) {
            if (activeEl.ended || activeEl.currentTime >= (activeEl.duration || Infinity) - 0.9) {
                activeEl.currentTime = 0;
            }
            const playPromise = activeEl.play();
            if (playPromise && typeof playPromise.then === 'function') {
                playPromise
                    .then(() => setIsVideoPlaying(true))
                    .catch(() => setIsVideoPlaying(false));
            }
        }

        // Delay pausing outgoing video layers until after the 1.1s opacity crossfade finishes
        const pauseTimer = window.setTimeout(() => {
            REAL_VIDEO_CLIPS.forEach((_, idx) => {
                const el = videoRefs.current[idx];
                if (el && idx !== activeVideoIdx) {
                    el.pause();
                }
            });
        }, 1150);

        return () => window.clearTimeout(pauseTimer);
    }, [activeVideoIdx]);

    const handleToggleVideoPlay = () => {
        const el = videoRefs.current[activeVideoIdx];
        if (!el) return;
        if (el.paused) {
            el.play().then(() => setIsVideoPlaying(true)).catch(() => {});
        } else {
            el.pause();
            setIsVideoPlaying(false);
        }
    };

    const advanceToNextVideoScene = () => {
        const now = Date.now();
        if (now - lastVideoSwitchRef.current < 1200) return;
        lastVideoSwitchRef.current = now;
        const nextIdx = (activeVideoIdx + 1) % REAL_VIDEO_CLIPS.length;
        const nextEl = videoRefs.current[nextIdx];
        if (nextEl) {
            nextEl.currentTime = 0;
            nextEl.play().catch(() => {});
        }
        setVideoProgress(0);
        setActiveVideoIdx(nextIdx);
    };

    const handleVideoTimeUpdate = (idx) => {
        if (idx !== activeVideoIdx) return;
        const el = videoRefs.current[idx];
        if (!el || !el.duration) return;
        setVideoProgress(Math.min(100, (el.currentTime / el.duration) * 100));

        // Start the crossfade 0.8s before the video ends so both videos stay in motion during the dissolve
        if (autoCycleVideos && el.duration > 2 && el.duration - el.currentTime <= 0.8) {
            advanceToNextVideoScene();
        }
    };

    const handleVideoEnded = (idx) => {
        if (idx !== activeVideoIdx) return;
        if (autoCycleVideos) {
            advanceToNextVideoScene();
        } else {
            const el = videoRefs.current[idx];
            if (el) {
                el.currentTime = 0;
                el.play().catch(() => {});
            }
        }
    };

    const handleFullscreenVideo = () => {
        const el = videoRefs.current[activeVideoIdx];
        if (!el) return;
        if (el.requestFullscreen) {
            el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
            el.webkitRequestFullscreen();
        }
    };

    return (
        <div className={styles['wrapper']}>
            {/* 1. ANIMATED HERO SECTION */}
            <section className={styles['hero-section']}>
                <div className={styles['hero']}>
                    <motion.div
                        className={styles['hero-text']}
                        initial={{opacity: 0, y: 24}}
                        animate={{opacity: 1, y: 0}}
                        transition={{duration: 0.65, ease: "easeOut"}}
                    >
                        <motion.div
                            className={styles['hero-pill']}
                            initial={{opacity: 0, scale: 0.9}}
                            animate={{opacity: 1, scale: 1}}
                            transition={{delay: 0.1, duration: 0.45}}
                        >
                            <span className={styles['pulse-dot']}/>
                            <span>FARM-TO-DOORSTEP IN 20 MINUTES</span>
                        </motion.div>

                        <motion.h1
                            className={styles['hero-title']}
                            initial={{opacity: 0, y: 18}}
                            animate={{opacity: 1, y: 0}}
                            transition={{delay: 0.18, duration: 0.55}}
                        >
                            Fresh Organic <span className={styles['highlight']}>Groceries</span> Delivered Fast.
                        </motion.h1>

                        <motion.p
                            className={styles['hero-subtitle']}
                            initial={{opacity: 0, y: 14}}
                            animate={{opacity: 1, y: 0}}
                            transition={{delay: 0.28, duration: 0.55}}
                        >
                            Skip the supermarket queues. Handpicked farm-fresh kale, ripe fruits, premium meats, and daily essentials delivered straight to your kitchen.
                        </motion.p>

                        <motion.div
                            className={styles['hero-cta-group']}
                            initial={{opacity: 0, y: 14}}
                            animate={{opacity: 1, y: 0}}
                            transition={{delay: 0.36, duration: 0.5}}
                        >
                            <Link className={'btn1'} to={'/products'}>
                                <span>Explore Fresh Aisles</span>
                                <span className="material-symbols-outlined">arrow_forward</span>
                            </Link>
                            <Link className={styles['secondary-cta']} to={'/orders'}>
                                <span className="material-symbols-outlined">local_shipping</span>
                                <span>Track Order</span>
                            </Link>
                        </motion.div>

                        <motion.div
                            className={styles['hero-stats']}
                            initial={{opacity: 0}}
                            animate={{opacity: 1}}
                            transition={{delay: 0.45, duration: 0.6}}
                        >
                            <div className={styles['stat-item']}>
                                <strong>350+</strong>
                                <span>Curated Products</span>
                            </div>
                            <div className={styles['stat-divider']}/>
                            <div className={styles['stat-item']}>
                                <strong>Up to 25%</strong>
                                <span>Flash Discounts</span>
                            </div>
                            <div className={styles['stat-divider']}/>
                            <div className={styles['stat-item']}>
                                <strong>100%</strong>
                                <span>Freshness Guarantee</span>
                            </div>
                        </motion.div>
                    </motion.div>

                    <div className={styles['hero-visual']}>
                        <div className={styles['glow-orb']}/>
                        <div className={styles['speed-lines']} aria-hidden="true">
                            <span className={styles['speed-line']}/>
                            <span className={styles['speed-line']}/>
                            <span className={styles['speed-line']}/>
                        </div>

                        <motion.div
                            className={`${styles['floating-card']} ${styles['float-top']}`}
                            animate={{y: [0, -9, 0]}}
                            transition={{duration: 3.2, repeat: Infinity, ease: "easeInOut"}}
                        >
                            <span className={styles['float-emoji']}>🥬</span>
                            <div>
                                <strong>100% Farm Fresh</strong>
                                <small>Daily Harvest Checked</small>
                            </div>
                        </motion.div>

                        <motion.div
                            className={styles['delivery']}
                            animate={{
                                y: [0, -11, 0],
                                rotate: [0, -1.2, 0.9, 0],
                            }}
                            transition={{
                                duration: 3.6,
                                repeat: Infinity,
                                ease: "easeInOut",
                            }}
                        >
                            <motion.img
                                drag
                                dragConstraints={{top: 0, right: 0, bottom: 0, left: 0}}
                                whileHover={{scale: 1.03}}
                                src={DeliveryImg}
                                alt={'Express Grocery Delivery'}
                            />
                            <div className={styles['scooter-shadow']} aria-hidden="true"/>
                        </motion.div>

                        <motion.div
                            className={`${styles['floating-card']} ${styles['float-bottom']}`}
                            animate={{y: [0, 9, 0]}}
                            transition={{
                                duration: 3.5,
                                repeat: Infinity,
                                ease: "easeInOut",
                                delay: 0.6,
                            }}
                        >
                            <span className={styles['float-emoji']}>⚡</span>
                            <div>
                                <strong>20-Min Dispatch</strong>
                                <small>Live Order Tracking</small>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </section>

            {/* 2. SHOP BY CATEGORY */}
            <section className={styles['section-container']}>
                <div className={styles['section-header']}>
                    <div>
                        <span className={styles['section-eyebrow']}>BROWSE BY AISLE</span>
                        <h2 className={styles['section-title']}>Shop by Category</h2>
                    </div>
                    <Link to={'/products'} className={styles['view-all-link']}>
                        <span>View All Aisles</span>
                        <span className="material-symbols-outlined">chevron_right</span>
                    </Link>
                </div>
                <Categories/>
            </section>

            {/* 2B. LIVE FARM-TO-KITCHEN REAL HD VIDEO SHOWCASE */}
            <section className={styles['section-container']}>
                <div className={styles['video-showcase-card']}>
                    <div className={styles['video-showcase-header']}>
                        <div>
                            <span className={styles['video-live-pill']}>
                                <span className={styles['video-live-dot']}/>
                                <span>REAL HD FOOTAGE • INSIDE KIJANIMART</span>
                            </span>
                            <h2 className={styles['section-title']}>
                                Watch How Your Groceries Go From Harvest to Doorstep
                            </h2>
                            <p className={styles['section-sub']}>
                                Real live-action 720p HD footage of our daily organic vegetable harvest, ripe orchard fruit grading, and supermarket aisle inspection.
                            </p>
                        </div>

                        <div className={styles['video-top-actions']}>
                            <button
                                type="button"
                                className={`${styles['video-mode-btn']} ${
                                    autoCycleVideos ? styles['video-mode-btn-active'] : ''
                                }`}
                                onClick={() => setAutoCycleVideos((v) => !v)}
                            >
                                <span className="material-symbols-outlined">
                                    {autoCycleVideos ? 'autoplay' : 'repeat_one'}
                                </span>
                                <span>
                                    {autoCycleVideos ? 'Auto-Advance Scenes: ON' : 'Loop Current Scene'}
                                </span>
                            </button>
                        </div>
                    </div>

                    <div className={styles['video-showcase-grid']}>
                        {/* Main Cinema Video Player (Pre-mounted stacked layers for zero-blink crossfades) */}
                        <div className={styles['video-stage-wrap']}>
                            <div className={styles['video-layers-stack']}>
                                {REAL_VIDEO_CLIPS.map((clip, idx) => {
                                    const isLayerActive = idx === activeVideoIdx;
                                    return (
                                        <video
                                            key={clip.id}
                                            ref={(el) => {
                                                videoRefs.current[idx] = el;
                                            }}
                                            className={`${styles['real-video-element']} ${
                                                isLayerActive
                                                    ? styles['real-video-layer-active']
                                                    : styles['real-video-layer-inactive']
                                            }`}
                                            autoPlay={isLayerActive}
                                            muted
                                            playsInline
                                            preload="auto"
                                            onClick={handleToggleVideoPlay}
                                            onTimeUpdate={() => handleVideoTimeUpdate(idx)}
                                            onEnded={() => handleVideoEnded(idx)}
                                            onPlay={() => {
                                                if (isLayerActive) setIsVideoPlaying(true);
                                            }}
                                            onPause={() => {
                                                if (isLayerActive) setIsVideoPlaying(false);
                                            }}
                                        >
                                            <source src={clip.localSrc} type="video/mp4"/>
                                            <source src={clip.remoteSrc} type="video/mp4"/>
                                        </video>
                                    );
                                })}
                            </div>

                            {/* Top HUD Overlay with Smooth Crossfading Chapter Badges */}
                            <div className={styles['video-hud-top']}>
                                <div className={styles['video-badge-stack']}>
                                    {REAL_VIDEO_CLIPS.map((clip, idx) => (
                                        <span
                                            key={clip.id}
                                            className={`${styles['video-chapter-badge']} ${
                                                idx === activeVideoIdx
                                                    ? styles['video-hud-layer-active']
                                                    : styles['video-hud-layer-inactive']
                                            }`}
                                        >
                                            {clip.badge}
                                        </span>
                                    ))}
                                </div>
                                <span className={styles['video-hd-tag']}>720p HD • REAL VIDEO</span>
                            </div>

                            {/* Bottom Cinema Caption & Controls */}
                            <div className={styles['video-hud-bottom']}>
                                <div className={styles['video-progress-track']}>
                                    <div
                                        className={styles['video-progress-fill']}
                                        style={{width: `${videoProgress}%`}}
                                    />
                                </div>

                                <div className={styles['video-hud-row']}>
                                    <div className={styles['video-caption-stack']}>
                                        {REAL_VIDEO_CLIPS.map((clip, idx) => (
                                            <div
                                                key={clip.id}
                                                className={`${styles['video-caption-block']} ${
                                                    idx === activeVideoIdx
                                                        ? styles['video-hud-layer-active']
                                                        : styles['video-hud-layer-inactive']
                                                }`}
                                            >
                                                <h3>{clip.title}</h3>
                                                <p>{clip.desc}</p>
                                                <div className={styles['video-metrics-row']}>
                                                    {clip.metrics.map((metric) => (
                                                        <span
                                                            key={metric}
                                                            className={styles['video-metric-chip']}
                                                        >
                                                            ✓ {metric}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className={styles['video-controls-cluster']}>
                                        <button
                                            type="button"
                                            className={styles['video-ctrl-btn']}
                                            onClick={handleToggleVideoPlay}
                                            aria-label={isVideoPlaying ? 'Pause video' : 'Play video'}
                                            title={isVideoPlaying ? 'Pause video' : 'Play video'}
                                        >
                                            <span className="material-symbols-outlined">
                                                {isVideoPlaying ? 'pause' : 'play_arrow'}
                                            </span>
                                        </button>

                                        <button
                                            type="button"
                                            className={styles['video-ctrl-btn']}
                                            onClick={handleFullscreenVideo}
                                            aria-label="Fullscreen video"
                                            title="Fullscreen video"
                                        >
                                            <span className="material-symbols-outlined">fullscreen</span>
                                        </button>

                                        <Link
                                            to={activeVideoClip.ctaLink}
                                            className={styles['video-cta-btn']}
                                        >
                                            <span>{activeVideoClip.ctaLabel}</span>
                                            <span className="material-symbols-outlined">arrow_forward</span>
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Right Column: Interactive 3-Scene Live Playlist with Smoothly Gliding Highlight */}
                        <div className={styles['video-playlist-col']}>
                            <div className={styles['video-playlist-head']}>
                                <strong>Live Video Chapters ({REAL_VIDEO_CLIPS.length})</strong>
                                <span>Click any scene to switch footage</span>
                            </div>

                            {REAL_VIDEO_CLIPS.map((clip, idx) => {
                                const isActive = idx === activeVideoIdx;
                                return (
                                    <button
                                        key={clip.id}
                                        type="button"
                                        className={`${styles['video-scene-card']} ${
                                            isActive ? styles['video-scene-card-active'] : ''
                                        }`}
                                        onClick={() => switchVideoScene(idx)}
                                    >
                                        {isActive && (
                                            <motion.div
                                                layoutId="activeVideoSceneGlider"
                                                className={styles['video-scene-glider']}
                                                transition={{
                                                    type: 'spring',
                                                    stiffness: 185,
                                                    damping: 26,
                                                    mass: 0.95,
                                                }}
                                            />
                                        )}
                                        <div className={styles['video-scene-inner']}>
                                            <div className={styles['video-scene-top']}>
                                                <span className={styles['video-scene-num']}>
                                                    SCENE {clip.chapter}
                                                </span>
                                                <span className={styles['video-scene-status']}>
                                                    <span className="material-symbols-outlined">
                                                        {isActive && isVideoPlaying
                                                            ? 'equalizer'
                                                            : 'play_circle'}
                                                    </span>
                                                    <span>
                                                        {isActive
                                                            ? isVideoPlaying
                                                                ? 'Now Playing'
                                                                : 'Paused'
                                                            : 'Watch Clip'}
                                                    </span>
                                                </span>
                                            </div>
                                            <h4>{clip.subtitle}</h4>
                                            <p>{clip.desc}</p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </section>

            {/* 3. JUST ARRIVED — FRESH NEWEST ADDITIONS */}
            {newestProducts.length > 0 && (
                <section className={styles['section-container']}>
                    <div className={styles['section-header']}>
                        <div>
                            <span className={styles['new-pill-tag']}>✨ JUST ARRIVED TODAY</span>
                            <h2 className={styles['section-title']}>Fresh New Arrivals</h2>
                            <p className={styles['section-sub']}>
                                Newly stocked groceries and newly approved farm partner produce—freshly listed at the top of our aisles.
                            </p>
                        </div>
                        <Link to={'/products'} className={styles['view-all-link']}>
                            <span>Explore Latest</span>
                            <span className="material-symbols-outlined">chevron_right</span>
                        </Link>
                    </div>

                    <FullRowProductCarousel
                        products={newestProducts}
                        addProductToCart={addProductToCart}
                    />
                </section>
            )}

            {/* 4. FLASH SALES WITH LIVE COUNTDOWN TIMER & ANIMATED SLIDESHOW */}
            {displayedFlashSales.length > 0 && (
                <section className={styles['section-container']}>
                    <div
                        className={styles['flash-shelf']}
                        onMouseEnter={() => setFlashPaused(true)}
                        onMouseLeave={() => setFlashPaused(false)}
                    >
                        <div className={styles['flash-shelf-header']}>
                            <div>
                                <span className={styles['flash-pill-tag']}>⚡ LIMITED-TIME FLASH DEALS</span>
                                <h2 className={styles['section-title']}>Today&apos;s Flash Sales &amp; Discounts</h2>
                                <p className={styles['section-sub']}>
                                    Auto-playing live deals — when the countdown reaches 00:00:00, each item automatically reverts to its original price.
                                </p>
                            </div>
                            <div className={styles['flash-right']}>
                                <div className={styles['countdown-box']} aria-label="Time remaining for the soonest flash deal">
                                    <span className={styles['countdown-label']}>Ends in</span>
                                    <div className={styles['countdown-digits']}>
                                        {countdown.days > 0 && (
                                            <>
                                                <span>{countdown.days}d</span>
                                                <small>:</small>
                                            </>
                                        )}
                                        <span>{countdown.hrs}h</span>
                                        <small>:</small>
                                        <span>{countdown.mins}m</span>
                                        <small>:</small>
                                        <span>{countdown.secs}s</span>
                                    </div>
                                </div>
                                <div className={styles['slideshow-controls']}>
                                    <button
                                        type="button"
                                        className={styles['slide-nav-btn']}
                                        onClick={handlePrevFlashSlide}
                                        aria-label="Previous flash deal"
                                    >
                                        <span className="material-symbols-outlined">chevron_left</span>
                                    </button>
                                    <button
                                        type="button"
                                        className={styles['slide-play-btn']}
                                        onClick={() => setFlashPaused((p) => !p)}
                                        aria-label={flashPaused ? "Resume slideshow" : "Pause slideshow"}
                                    >
                                        <span className="material-symbols-outlined">
                                            {flashPaused ? 'play_arrow' : 'pause'}
                                        </span>
                                        <span>{safeSlideIdx + 1} / {displayedFlashSales.length}</span>
                                    </button>
                                    <button
                                        type="button"
                                        className={styles['slide-nav-btn']}
                                        onClick={handleNextFlashSlide}
                                        aria-label="Next flash deal"
                                    >
                                        <span className="material-symbols-outlined">chevron_right</span>
                                    </button>
                                </div>
                                <Link to={'/products?flash=true'} className={styles['view-all-link']}>
                                    <span>Shop All Deals</span>
                                    <span className="material-symbols-outlined">chevron_right</span>
                                </Link>
                            </div>
                        </div>

                        {/* 1. Animated Flash Deal Spotlight Banner (Pre-mounted stacked slides for zero-blink crossfades) */}
                        {spotlightFlashProduct && (
                            <div className={styles['flash-slideshow-stage']}>
                                <div className={styles['flash-spotlight-stage-grid']}>
                                    {displayedFlashSales.map((slideProd, idx) => {
                                        const isActiveSlide = idx === safeSlideIdx;
                                        const slideRemaining = formatRemainingTime(
                                            getFlashSaleEndMs(slideProd, nowMs),
                                            nowMs
                                        );
                                        return (
                                            <div
                                                key={slideProd.product_id || idx}
                                                aria-hidden={!isActiveSlide}
                                                className={`${styles['flash-spotlight-slide']} ${
                                                    isActiveSlide
                                                        ? styles['flash-spotlight-slide-active']
                                                        : flashSlideDirection >= 0
                                                        ? styles['flash-spotlight-slide-hidden-next']
                                                        : styles['flash-spotlight-slide-hidden-prev']
                                                }`}
                                            >
                                                <div className={styles['flash-spotlight-media']}>
                                                    <span className={styles['flash-spotlight-discount']}>
                                                        ⚡ -{getDiscountPercent(slideProd, nowMs)}% OFF
                                                    </span>
                                                    <Link
                                                        to={`/products/${slideProd.product_id}`}
                                                        className={styles['flash-spotlight-media-link']}
                                                        tabIndex={isActiveSlide ? 0 : -1}
                                                    >
                                                        <img
                                                            src={slideProd.image}
                                                            alt={slideProd.name}
                                                            decoding="async"
                                                        />
                                                    </Link>
                                                </div>

                                                <div className={styles['flash-spotlight-body']}>
                                                    <div className={styles['flash-spotlight-meta']}>
                                                        <span className={styles['flash-spotlight-cat']}>
                                                            {slideProd.category}
                                                        </span>
                                                        {slideRemaining && (
                                                            <span className={styles['flash-spotlight-timer']}>
                                                                ⏱ Deal ends in{' '}
                                                                {slideRemaining.days > 0
                                                                    ? `${slideRemaining.days}d `
                                                                    : ''}
                                                                {slideRemaining.hrs}:{slideRemaining.mins}:
                                                                {slideRemaining.secs}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <Link
                                                        to={`/products/${slideProd.product_id}`}
                                                        className={styles['flash-spotlight-title']}
                                                        tabIndex={isActiveSlide ? 0 : -1}
                                                    >
                                                        {slideProd.name}
                                                    </Link>

                                                    <p className={styles['flash-spotlight-desc']}>
                                                        {slideProd.description ||
                                                            `Farm-fresh ${slideProd.name} (${slideProd.weight || 500}${slideProd.measurement || 'g'}) at a limited-time flash discount. Reverts automatically to ${formatKES(getOriginalPrice(slideProd))} KES when the timer ends.`}
                                                    </p>

                                                    <div className={styles['flash-spotlight-pricing']}>
                                                        <strong className={styles['flash-spotlight-price']}>
                                                            {formatKES(getEffectivePrice(slideProd, nowMs))} KES
                                                        </strong>
                                                        <span className={styles['flash-spotlight-original']}>
                                                            {formatKES(getOriginalPrice(slideProd))} KES
                                                        </span>
                                                        <span className={styles['flash-spotlight-save']}>
                                                            Save {formatKES(getUnitSavings(slideProd, nowMs))} KES
                                                        </span>
                                                    </div>

                                                    <div className={styles['flash-spotlight-actions']}>
                                                        <button
                                                            type="button"
                                                            className={'btn1'}
                                                            tabIndex={isActiveSlide ? 0 : -1}
                                                            onClick={() =>
                                                                addProductToCart &&
                                                                addProductToCart(slideProd, 1)
                                                            }
                                                        >
                                                            <span className="material-symbols-outlined">
                                                                add_shopping_cart
                                                            </span>
                                                            <span>Claim Flash Deal</span>
                                                        </button>
                                                        <Link
                                                            to={`/products/${slideProd.product_id}`}
                                                            className={styles['secondary-cta']}
                                                            tabIndex={isActiveSlide ? 0 : -1}
                                                        >
                                                            <span>View Product Specs</span>
                                                            <span className="material-symbols-outlined">
                                                                arrow_forward
                                                            </span>
                                                        </Link>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Interactive Slideshow Progress Dots inside Banner */}
                                <div className={styles['flash-dots-bar']}>
                                    {displayedFlashSales.map((prod, idx) => (
                                        <button
                                            key={prod.product_id || idx}
                                            type="button"
                                            className={`${styles['flash-dot']} ${
                                                idx === safeSlideIdx ? styles['flash-dot-active'] : ''
                                            }`}
                                            onClick={() => handleSelectFlashSlide(idx)}
                                            aria-label={`View flash deal ${idx + 1}: ${prod.name}`}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* 2. Single-Row Horizontal Auto-Sliding Flash Sales Carousel (Never overflows to a 2nd row) */}
                        <div className={styles['full-row-slider-shell']}>
                            {flashLen > 1 && (
                                <button
                                    type="button"
                                    className={`${styles['row-arrow-btn']} ${styles['row-arrow-left']}`}
                                    onClick={handlePrevFlashSlide}
                                    aria-label="Previous flash deal"
                                >
                                    <span className="material-symbols-outlined">chevron_left</span>
                                </button>
                            )}

                            <div className={styles['flash-row-viewport']}>
                                <div
                                    className={`${styles['flash-row-track']} ${
                                        flashSnapping ? styles['flash-row-track-snap'] : ''
                                    }`}
                                    style={{'--slide-idx': flashSlideIdx}}
                                >
                                    {flashTrackItems.map((product, idx) => {
                                        const logicalIdx = flashLen > 0 ? idx % flashLen : idx;
                                        const isActiveCard = logicalIdx === safeSlideIdx;
                                        return (
                                            <div
                                                key={`${product.product_id || idx}-${idx}`}
                                                className={`${styles['flash-row-item']} ${
                                                    isActiveCard ? styles['flash-card-active-ring'] : ''
                                                }`}
                                                onClick={() => handleSelectFlashSlide(logicalIdx)}
                                            >
                                                <ProductCard
                                                    product={product}
                                                    addProductToCart={addProductToCart}
                                                    showFlashTimer={true}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {flashLen > 1 && (
                                <button
                                    type="button"
                                    className={`${styles['row-arrow-btn']} ${styles['row-arrow-right']}`}
                                    onClick={handleNextFlashSlide}
                                    aria-label="Next flash deal"
                                >
                                    <span className="material-symbols-outlined">chevron_right</span>
                                </button>
                            )}
                        </div>
                    </div>
                </section>
            )}

            {/* 5. DUAL EDITORIAL SPOTLIGHT BANNERS (ORGANIC HARVEST + SELLER MARKETPLACE) */}
            <section className={styles['section-container']}>
                <div className={styles['promo-grid']}>
                    <motion.div
                        className={`${styles['promo-card']} ${styles['promo-emerald']}`}
                        initial={{opacity: 0, x: -28, y: 16}}
                        whileInView={{opacity: 1, x: 0, y: 0}}
                        viewport={{once: true, amount: 0.25}}
                        whileHover={{y: -6}}
                        transition={{duration: 0.55, ease: [0.22, 1, 0.36, 1]}}
                    >
                        <div className={styles['promo-content']}>
                            <span className={styles['promo-eyebrow']}>🌿 DIRECT FROM KENYAN HIGHLANDS</span>
                            <h3>Certified Organic Greens &amp; Daily Harvest</h3>
                            <p>
                                Handpicked every morning in Limuru, Kiambu &amp; Rift Valley farms. Zero middlemen, full nutrition specs, and up to 25% off daily bundles.
                            </p>
                            <Link
                                to="/products?category=Fruits%20and%20Vegetables"
                                className={styles['promo-btn-light']}
                            >
                                <span>Shop Fruits &amp; Vegetables</span>
                                <span className="material-symbols-outlined">arrow_forward</span>
                            </Link>
                        </div>
                        <motion.div
                            className={styles['promo-badge-circle']}
                            animate={{y: [0, -7, 0], rotate: [0, 3, -3, 0]}}
                            transition={{duration: 4, repeat: Infinity, ease: 'easeInOut'}}
                        >
                            <strong>100%</strong>
                            <small>Organic</small>
                        </motion.div>
                    </motion.div>

                    <motion.div
                        className={`${styles['promo-card']} ${styles['promo-dark']}`}
                        initial={{opacity: 0, x: 28, y: 16}}
                        whileInView={{opacity: 1, x: 0, y: 0}}
                        viewport={{once: true, amount: 0.25}}
                        whileHover={{y: -6}}
                        transition={{duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1]}}
                    >
                        <div className={styles['promo-content']}>
                            <span className={styles['promo-eyebrow-gold']}>🏪 KIJANIMART SELLER MARKETPLACE</span>
                            <h3>Grow Your Farm or Grocery Business Online</h3>
                            <p>
                                Join verified local producers on KijaniMart. List products, monitor live earnings, track customer ratings, and fulfill orders in our Seller Portal.
                            </p>
                            <a
                                href="/seller"
                                target="_blank"
                                rel="noopener noreferrer"
                                className={styles['promo-btn-emerald']}
                            >
                                <span>Open Seller Portal</span>
                                <span className="material-symbols-outlined">open_in_new</span>
                            </a>
                        </div>
                        <motion.div
                            className={styles['promo-badge-dark']}
                            animate={{y: [0, -7, 0]}}
                            transition={{duration: 3.6, repeat: Infinity, ease: 'easeInOut', delay: 0.5}}
                        >
                            <span className="material-symbols-outlined">storefront</span>
                            <small>Partner Hub</small>
                        </motion.div>
                    </motion.div>
                </div>
            </section>

            {/* 6. PERSONALIZED / RECOMMENDED FRESH PICKS */}
            <section className={styles['section-container']}>
                <div className={styles['section-header']}>
                    <div>
                        <span className={styles['section-eyebrow']}>
                            {products[0]?.personalized && user?.first_name
                                ? `PERSONALIZED FOR ${user.first_name.toUpperCase()}`
                                : 'HANDPICKED FOR YOU'}
                        </span>
                        <h2 className={styles['section-title']}>Recommended Fresh Picks</h2>
                    </div>
                    <Link to={'/products'} className={styles['view-all-link']}>
                        <span>See All 350+ Products</span>
                        <span className="material-symbols-outlined">chevron_right</span>
                    </Link>
                </div>

                {isPending && products.length === 0 ? (
                    <Loading text={'Curating fresh picks...'}/>
                ) : (
                    <div className={styles['categories-wrapper']}>
                        {products.map((item, i) => {
                            const shelfLink = item.is_personalized_shelf
                                ? '/products'
                                : `/products?category=${encodeURIComponent(item.category)}`;
                            return (
                                <div key={item.category || i} className={styles['category-wrapper']}>
                                    <div className={styles['category-shelf-head']}>
                                        <div className={styles['shelf-title-col']}>
                                            <div className={'heading2'}>
                                                <Link to={shelfLink}>{item.category}</Link>
                                            </div>
                                            {item.subtitle && (
                                                <p className={styles['shelf-subtitle']}>
                                                    {item.personalized ? '✨ ' : ''}
                                                    {item.subtitle}
                                                </p>
                                            )}
                                        </div>
                                        <Link to={shelfLink} className={styles['shelf-more']}>
                                            {item.is_personalized_shelf
                                                ? 'Browse Full Catalog →'
                                                : `Explore ${item.category} →`}
                                        </Link>
                                    </div>
                                    <FullRowProductCarousel
                                        products={item.products}
                                        addProductToCart={addProductToCart}
                                        showReason={Boolean(item.is_personalized_shelf)}
                                    />
                                </div>
                            );
                        })}
                        <div className={styles['see-all-wrap']}>
                            <Link to={'/products'} className={'btn1'}>
                                <span>Browse Full Supermarket Catalog</span>
                                <span className="material-symbols-outlined">storefront</span>
                            </Link>
                        </div>
                    </div>
                )}
            </section>

            {/* 7. HOW KIJANIMART WORKS (4-STEP EXPRESS JOURNEY) */}
            <section className={styles['section-container']}>
                <motion.div
                    className={styles['how-band']}
                    initial={{opacity: 0, y: 24}}
                    whileInView={{opacity: 1, y: 0}}
                    viewport={{once: true, amount: 0.2}}
                    transition={{duration: 0.55, ease: [0.22, 1, 0.36, 1]}}
                >
                    <div className={styles['center-header']}>
                        <span className={styles['section-eyebrow']}>SIMPLE &amp; TRANSPARENT</span>
                        <h2 className={styles['section-title']}>From Highland Farm to Your Kitchen in 4 Steps</h2>
                        <p className={styles['center-sub']}>
                            Real-time stock locking, live delivery progress timelines, and instant downloadable POS receipts on every order.
                        </p>
                    </div>

                    <div className={styles['steps-grid']}>
                        {HOW_IT_WORKS.map((item, idx) => (
                            <motion.div
                                key={item.step}
                                className={styles['step-card']}
                                initial={{opacity: 0, y: 26}}
                                whileInView={{opacity: 1, y: 0}}
                                viewport={{once: true, amount: 0.2}}
                                whileHover={{y: -8, scale: 1.015}}
                                transition={{
                                    duration: 0.5,
                                    delay: idx * 0.11,
                                    ease: [0.22, 1, 0.36, 1],
                                }}
                            >
                                <div className={styles['step-top']}>
                                    <motion.div
                                        className={styles['step-icon']}
                                        animate={{y: [0, -4, 0]}}
                                        transition={{
                                            duration: 2.8,
                                            repeat: Infinity,
                                            ease: 'easeInOut',
                                            delay: idx * 0.35,
                                        }}
                                    >
                                        <span className="material-symbols-outlined">{item.icon}</span>
                                    </motion.div>
                                    <span className={styles['step-num']}>{item.step}</span>
                                </div>
                                <h3>{item.title}</h3>
                                <p>{item.desc}</p>
                            </motion.div>
                        ))}
                    </div>
                </motion.div>
            </section>

            {/* 8. LIVE PICKUP STATIONS & EXPRESS DELIVERY COVERAGE */}
            <section className={styles['section-container']}>
                <div className={styles['section-header']}>
                    <div>
                        <span className={styles['section-eyebrow']}>FLEXIBLE FULFILLMENT • LIVE BACKEND HUBS</span>
                        <h2 className={styles['section-title']}>Doorstep Delivery &amp; Free Pickup Hubs</h2>
                        <p className={styles['section-sub']}>
                            Choose 20-minute express doorstep dispatch or collect free at any KijaniMart Pickup Station across Nairobi.
                        </p>
                    </div>
                    <Link to={'/shipping'} className={styles['view-all-link']}>
                        <span>Track My Shipments</span>
                        <span className="material-symbols-outlined">chevron_right</span>
                    </Link>
                </div>

                <div className={styles['hubs-grid']}>
                    <motion.div
                        className={styles['doorstep-highlight-card']}
                        initial={{opacity: 0, x: -24, y: 16}}
                        whileInView={{opacity: 1, x: 0, y: 0}}
                        viewport={{once: true, amount: 0.25}}
                        whileHover={{y: -5}}
                        transition={{duration: 0.55, ease: [0.22, 1, 0.36, 1]}}
                    >
                        <span className={styles['hub-badge-green']}>⚡ 20-MIN EXPRESS</span>
                        <h3>Direct Doorstep Rider Dispatch</h3>
                        <p>
                            Chilled coolers, insulated grocery bags, and live status notifications at every milestone—from Order Placed to Delivered.
                        </p>
                        <ul className={styles['hub-perks']}>
                            <li>
                                <span className="material-symbols-outlined">check_circle</span>
                                Free express delivery across Nairobi estates
                            </li>
                            <li>
                                <span className="material-symbols-outlined">check_circle</span>
                                Live email + bell status alerts &amp; POS PDF receipt
                            </li>
                            <li>
                                <span className="material-symbols-outlined">check_circle</span>
                                Rate your produce &amp; seller after delivery
                            </li>
                        </ul>
                        <Link to="/products" className={styles['hub-cta']}>
                            <span>Start an Express Order</span>
                            <span className="material-symbols-outlined">arrow_forward</span>
                        </Link>
                    </motion.div>

                    <div className={styles['stations-list-grid']}>
                        {(activeStations.length > 0
                            ? activeStations
                            : [
                                  {
                                      station_id: 'hub-1',
                                      name: 'Westlands KijaniMart Hub',
                                      area: 'Westlands',
                                      city: 'Nairobi',
                                      landmark: 'Near Sarit Centre Main Gate',
                                      opening_hours: 'Mon–Sun: 7:00 AM – 9:00 PM',
                                  },
                                  {
                                      station_id: 'hub-2',
                                      name: 'Kilimani Green Point',
                                      area: 'Kilimani',
                                      city: 'Nairobi',
                                      landmark: 'Yaya Centre Arcade',
                                      opening_hours: 'Mon–Sun: 7:30 AM – 8:30 PM',
                                  },
                                  {
                                      station_id: 'hub-3',
                                      name: 'CBD Express Collection',
                                      area: 'Nairobi CBD',
                                      city: 'Nairobi',
                                      landmark: 'Kenyatta Avenue Ground Floor',
                                      opening_hours: 'Mon–Sat: 7:00 AM – 8:00 PM',
                                  },
                                  {
                                      station_id: 'hub-4',
                                      name: 'Karen Garden Hub',
                                      area: 'Karen',
                                      city: 'Nairobi',
                                      landmark: 'The Hub Karen East Wing',
                                      opening_hours: 'Mon–Sun: 8:00 AM – 8:00 PM',
                                  },
                              ]
                        ).map((st, idx) => (
                            <motion.div
                                key={st.station_id || st._id || st.name}
                                className={styles['station-card']}
                                initial={{opacity: 0, y: 22}}
                                whileInView={{opacity: 1, y: 0}}
                                viewport={{once: true, amount: 0.2}}
                                whileHover={{y: -6, scale: 1.01}}
                                transition={{
                                    duration: 0.48,
                                    delay: idx * 0.1,
                                    ease: [0.22, 1, 0.36, 1],
                                }}
                            >
                                <div className={styles['station-top']}>
                                    <span className={styles['station-icon']}>
                                        <span className="material-symbols-outlined">storefront</span>
                                    </span>
                                    <span className={styles['free-tag']}>FREE PICKUP</span>
                                </div>
                                <h4>{st.name}</h4>
                                <p className={styles['station-loc']}>
                                    <span className="material-symbols-outlined">location_on</span>
                                    <span>
                                        {[st.landmark, st.area, st.city].filter(Boolean).join(', ')}
                                    </span>
                                </p>
                                {st.opening_hours && (
                                    <p className={styles['station-hours']}>
                                        <span className="material-symbols-outlined">schedule</span>
                                        <span>{st.opening_hours}</span>
                                    </p>
                                )}
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* 9. VERIFIED CUSTOMER REVIEWS & TRUST METRICS (LIVE FROM BACKEND) */}
            <section className={styles['section-container']}>
                <motion.div
                    className={styles['reviews-band']}
                    initial={{opacity: 0, y: 24}}
                    whileInView={{opacity: 1, y: 0}}
                    viewport={{once: true, amount: 0.2}}
                    transition={{duration: 0.55, ease: [0.22, 1, 0.36, 1]}}
                >
                    <div className={styles['reviews-header']}>
                        <div>
                            <span className={styles['section-eyebrow']}>
                                {backendReviews.length > 0
                                    ? `LIVE VERIFIED BUYER REVIEWS (${backendReviews.length} FROM DELIVERED ORDERS)`
                                    : 'LOVED BY NAIROBI HOUSEHOLDS'}
                            </span>
                            <h2 className={styles['section-title']}>What Our Shoppers Say</h2>
                        </div>
                        <div className={styles['reviews-header-right']}>
                            {allReviews.length > 3 && (
                                <div className={styles['slideshow-controls']}>
                                    <button
                                        type="button"
                                        className={styles['slide-nav-btn']}
                                        onClick={() =>
                                            setReviewStartIdx((prev) =>
                                                prev <= 0 ? maxReviewStart : prev - 1
                                            )
                                        }
                                        aria-label="Previous customer reviews"
                                    >
                                        <span className="material-symbols-outlined">chevron_left</span>
                                    </button>
                                    <button
                                        type="button"
                                        className={styles['slide-nav-btn']}
                                        onClick={() =>
                                            setReviewStartIdx((prev) =>
                                                prev >= maxReviewStart ? 0 : prev + 1
                                            )
                                        }
                                        aria-label="Next customer reviews"
                                    >
                                        <span className="material-symbols-outlined">chevron_right</span>
                                    </button>
                                </div>
                            )}
                            <div className={styles['trust-metrics']}>
                                <div>
                                    <strong>{reviewStats.avgRating} ★</strong>
                                    <small>Verified Rating</small>
                                </div>
                                <div>
                                    <strong>20 min</strong>
                                    <small>Avg Dispatch</small>
                                </div>
                                <div>
                                    <strong>100%</strong>
                                    <small>Verified Buyers</small>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className={styles['testimonials-grid']}>
                        {visibleReviews.map((t, idx) => (
                            <motion.div
                                key={t.review_id || `${t.name}-${idx}`}
                                className={styles['testimonial-card']}
                                initial={{opacity: 0, y: 22}}
                                whileInView={{opacity: 1, y: 0}}
                                viewport={{once: true, amount: 0.2}}
                                whileHover={{y: -7, scale: 1.01}}
                                transition={{
                                    duration: 0.48,
                                    delay: idx * 0.1,
                                    ease: [0.22, 1, 0.36, 1],
                                }}
                            >
                                <div className={styles['t-top-row']}>
                                    <div className={styles['t-stars']}>
                                        {'★'.repeat(Math.min(5, Math.max(1, Number(t.rating || 5))))}
                                    </div>
                                    <span className={styles['t-verified-pill']}>
                                        ✓ Verified Buyer
                                    </span>
                                </div>

                                <p className={styles['t-quote']}>&ldquo;{t.quote}&rdquo;</p>

                                {t.product_id && t.product_name && (
                                    <Link
                                        to={`/products/${t.product_id}`}
                                        className={styles['t-product-chip']}
                                    >
                                        {t.product_image && (
                                            <img
                                                src={t.product_image}
                                                alt={t.product_name}
                                                className={styles['t-product-thumb']}
                                            />
                                        )}
                                        <span>Reviewed: {t.product_name}</span>
                                        <span className="material-symbols-outlined">arrow_outward</span>
                                    </Link>
                                )}

                                <div className={styles['t-author']}>
                                    {t.avatar ? (
                                        <img
                                            src={t.avatar}
                                            alt={t.name}
                                            className={styles['t-avatar-img']}
                                        />
                                    ) : (
                                        <div className={styles['t-avatar']}>
                                            {(t.name || 'V').charAt(0).toUpperCase()}
                                        </div>
                                    )}
                                    <div>
                                        <strong>{t.name}</strong>
                                        <small>
                                            {t.area} • {t.tag}
                                        </small>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </motion.div>
            </section>

            {/* 10. WHY CHOOSE KIJANIMART */}
            <section className={styles['why-section']}>
                <div className={styles['why']}>
                    {[
                        {
                            icon: DeliveryIcon,
                            alt: 'Delivery',
                            title: 'Under 20 Minutes',
                            desc: 'Hyper-local riders deliver your groceries hot, chilled, and on time.',
                        },
                        {
                            icon: ReliableIcon,
                            alt: 'Reliable',
                            title: 'Farm-Fresh Quality',
                            desc: 'Every vegetable, fruit, and cut of meat is quality-inspected daily.',
                        },
                        {
                            icon: PricesIcon,
                            alt: 'Prices',
                            title: 'Unbeatable Local Prices',
                            desc: 'Direct farm partnerships mean lower prices and daily bundle offers.',
                        },
                    ].map((feature, idx) => (
                        <motion.div
                            key={feature.title}
                            className={styles['why-component']}
                            initial={{opacity: 0, y: 22}}
                            whileInView={{opacity: 1, y: 0}}
                            viewport={{once: true, amount: 0.25}}
                            whileHover={{y: -6, scale: 1.015}}
                            transition={{
                                duration: 0.48,
                                delay: idx * 0.11,
                                ease: [0.22, 1, 0.36, 1],
                            }}
                        >
                            <motion.div
                                className={styles['why-icon-box']}
                                animate={{y: [0, -4, 0]}}
                                transition={{
                                    duration: 3,
                                    repeat: Infinity,
                                    ease: 'easeInOut',
                                    delay: idx * 0.4,
                                }}
                            >
                                <img src={feature.icon} alt={feature.alt}/>
                            </motion.div>
                            <div className={'why-text'}>
                                <div className={styles['why-title']}>{feature.title}</div>
                                <div className={styles['why-desc']}>{feature.desc}</div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            </section>

            {/* 11. INTERACTIVE FAQ ACCORDION */}
            <section className={styles['section-container']}>
                <div className={styles['faq-wrap']}>
                    <motion.div
                        className={styles['center-header']}
                        initial={{opacity: 0, y: 18}}
                        whileInView={{opacity: 1, y: 0}}
                        viewport={{once: true, amount: 0.3}}
                        transition={{duration: 0.5}}
                    >
                        <span className={styles['section-eyebrow']}>GOT QUESTIONS?</span>
                        <h2 className={styles['section-title']}>Frequently Asked Questions</h2>
                        <p className={styles['center-sub']}>
                            Everything you need to know about KijaniMart express delivery, Pickup Stations, POS receipts, and selling with us.
                        </p>
                    </motion.div>

                    <div className={styles['faq-list']}>
                        {FAQ_ITEMS.map((item, idx) => {
                            const isOpen = openFaqIdx === idx;
                            return (
                                <motion.div
                                    key={idx}
                                    initial={{opacity: 0, y: 14}}
                                    whileInView={{opacity: 1, y: 0}}
                                    viewport={{once: true, amount: 0.15}}
                                    transition={{duration: 0.4, delay: idx * 0.06}}
                                    className={`${styles['faq-item']} ${isOpen ? styles['faq-open'] : ''}`}
                                >
                                    <button
                                        type="button"
                                        className={styles['faq-trigger']}
                                        onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                                        aria-expanded={isOpen}
                                    >
                                        <span>{item.q}</span>
                                        <motion.span
                                            className="material-symbols-outlined"
                                            animate={{rotate: isOpen ? 180 : 0}}
                                            transition={{duration: 0.28, ease: 'easeOut'}}
                                        >
                                            {isOpen ? 'remove' : 'add'}
                                        </motion.span>
                                    </button>
                                    <AnimatePresence initial={false}>
                                        {isOpen && (
                                            <motion.div
                                                key="faq-body"
                                                initial={{height: 0, opacity: 0}}
                                                animate={{height: 'auto', opacity: 1}}
                                                exit={{height: 0, opacity: 0}}
                                                transition={{
                                                    duration: 0.32,
                                                    ease: [0.22, 1, 0.36, 1],
                                                }}
                                                style={{overflow: 'hidden'}}
                                            >
                                                <p className={styles['faq-answer']}>{item.a}</p>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </motion.div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* 12. BOTTOM CONVERSION BANNER */}
            <section className={styles['section-container']}>
                <motion.div
                    className={styles['final-cta-banner']}
                    initial={{opacity: 0, y: 24, scale: 0.99}}
                    whileInView={{opacity: 1, y: 0, scale: 1}}
                    viewport={{once: true, amount: 0.25}}
                    transition={{duration: 0.55, ease: [0.22, 1, 0.36, 1]}}
                >
                    <div className={styles['final-cta-text']}>
                        <span className={styles['final-pill']}>⚡ READY TO SHOP FRESH?</span>
                        <h2>Fill Your Basket with Farm-Fresh Groceries Today</h2>
                        <p>
                            Enjoy free express delivery, verified local produce, real-time tracking, and instant POS PDF receipts on every order.
                        </p>
                    </div>
                    <div className={styles['final-cta-actions']}>
                        <Link to="/products" className={styles['final-btn-primary']}>
                            <span>Start Shopping Now</span>
                            <span className="material-symbols-outlined">shopping_cart</span>
                        </Link>
                        <a
                            href="/seller"
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles['final-btn-outline']}
                        >
                            <span>Become a Seller</span>
                            <span className="material-symbols-outlined">open_in_new</span>
                        </a>
                    </div>
                </motion.div>
            </section>
        </div>
    );
};

export default Home;
