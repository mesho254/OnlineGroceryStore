import styles from './products.module.css';
import {useEffect, useMemo, useRef, useState} from "react";
import {Link, useLocation} from "react-router-dom";
import {useInfiniteQuery} from "@tanstack/react-query";
import * as api from "../../api";
import ProductCard from "../../components/product-card/ProductCard";
import Categories from "../../components/categories/Categories";
import Loading from "../../components/loading/Loading";
import {
    formatRemainingTime,
    getSoonestFlashSaleEndMs,
    useLiveClock,
} from "../../utils/flashCountdown";
import {
    getDiscountPercent,
    getEffectivePrice,
} from "../../utils/pricing";

const PRICE_BRACKETS = [
    {id: 'ALL', label: 'All Prices', min: 0, max: Infinity},
    {id: 'UNDER_150', label: '≤ 150 KES', min: 0, max: 150},
    {id: '150_350', label: '150 – 350 KES', min: 150, max: 350},
    {id: '350_700', label: '350 – 700 KES', min: 350, max: 700},
    {id: '700_PLUS', label: '700+ KES', min: 700, max: Infinity},
];

const SORT_OPTIONS = [
    {id: 'featured', label: 'Sort: Featured & Newest'},
    {id: 'price_asc', label: 'Price: Low to High'},
    {id: 'price_desc', label: 'Price: High to Low'},
    {id: 'discount_desc', label: 'Biggest Discount %'},
    {id: 'rating_desc', label: 'Highest Rated (★)'},
    {id: 'name_asc', label: 'Name: A to Z'},
];

const Products = ({addProductToCart}) => {
    const location = useLocation();
    const loadMoreRef = useRef(null);

    const query = new URLSearchParams(location.search);
    const search = query.get('search') || null;
    const rawCategory = query.get('category');
    const category = rawCategory && rawCategory !== 'All' ? rawCategory : null;
    const isFlashOnly = query.get('flash') === 'true';

    // Additional Interactive Filter & Sort State
    const [organicOnly, setOrganicOnly] = useState(false);
    const [topRatedOnly, setTopRatedOnly] = useState(false);
    const [inStockOnly, setInStockOnly] = useState(false);
    const [priceBracket, setPriceBracket] = useState('ALL');
    const [sortBy, setSortBy] = useState('featured');
    const [quickFilterText, setQuickFilterText] = useState('');

    const hasCustomFilters =
        organicOnly ||
        topRatedOnly ||
        inStockOnly ||
        priceBracket !== 'ALL' ||
        sortBy !== 'featured' ||
        quickFilterText.trim().length > 0;

    const resetCustomFilters = () => {
        setOrganicOnly(false);
        setTopRatedOnly(false);
        setInStockOnly(false);
        setPriceBracket('ALL');
        setSortBy('featured');
        setQuickFilterText('');
    };

    const {
        data,
        isPending,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage
    } = useInfiniteQuery({
        queryKey: ['products', {category, search, flash: isFlashOnly}],
        queryFn: async ({pageParam = 1}) => {
            if (search) {
                const res = await api.productsSearch(search, pageParam);
                return {...res.data, currentPage: pageParam};
            }
            const res = await api.getProductsPerPage(pageParam, category, isFlashOnly);
            return {...res.data, currentPage: pageParam};
        },
        initialPageParam: 1,
        getNextPageParam: (lastPage) => {
            const totalPages = Number(lastPage?.total_pages || 0);
            const nextPage = Number(lastPage?.currentPage || 1) + 1;
            return nextPage <= totalPages ? nextPage : undefined;
        },
        staleTime: 2 * 60 * 1000,
        placeholderData: (previousData) => previousData,
    });

    // When a custom filter or sort is active, automatically load any remaining pages so the full catalog is filtered
    useEffect(() => {
        if (hasCustomFilters && hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
        }
    }, [hasCustomFilters, hasNextPage, isFetchingNextPage, fetchNextPage]);

    useEffect(() => {
        const sentinel = loadMoreRef.current;
        if (!sentinel) return;

        const observer = new IntersectionObserver(
            (entries) => {
                const first = entries[0];
                if (first.isIntersecting && hasNextPage && !isFetchingNextPage) {
                    fetchNextPage();
                }
            },
            {rootMargin: '280px'}
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

    const rawProducts = useMemo(
        () => data?.pages?.flatMap((pageData) => pageData?.products || []) || [],
        [data]
    );
    const nowMs = useLiveClock(isFlashOnly);

    const filteredProducts = useMemo(() => {
        const activeBracket =
            PRICE_BRACKETS.find((b) => b.id === priceBracket) || PRICE_BRACKETS[0];
        const q = quickFilterText.trim().toLowerCase();

        const list = rawProducts.filter((prod) => {
            if (!prod) return false;
            if (organicOnly && prod.is_organic === false) return false;
            if (topRatedOnly && Number(prod.rating || 4.7) < 4.8) return false;
            if (inStockOnly && Number(prod.stock ?? 0) <= 0) return false;

            const effPrice = getEffectivePrice(prod, nowMs);
            if (effPrice < activeBracket.min || effPrice > activeBracket.max) {
                return false;
            }

            if (q) {
                const hay = `${prod.name || ''} ${prod.category || ''} ${prod.brand || ''} ${
                    prod.origin || ''
                } ${prod.seller?.name || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        if (sortBy === 'price_asc') {
            return [...list].sort(
                (a, b) => getEffectivePrice(a, nowMs) - getEffectivePrice(b, nowMs)
            );
        }
        if (sortBy === 'price_desc') {
            return [...list].sort(
                (a, b) => getEffectivePrice(b, nowMs) - getEffectivePrice(a, nowMs)
            );
        }
        if (sortBy === 'discount_desc') {
            return [...list].sort(
                (a, b) => getDiscountPercent(b, nowMs) - getDiscountPercent(a, nowMs)
            );
        }
        if (sortBy === 'rating_desc') {
            return [...list].sort(
                (a, b) => Number(b.rating || 4.7) - Number(a.rating || 4.7)
            );
        }
        if (sortBy === 'name_asc') {
            return [...list].sort((a, b) =>
                String(a.name || '').localeCompare(String(b.name || ''))
            );
        }
        return list;
    }, [
        rawProducts,
        organicOnly,
        topRatedOnly,
        inStockOnly,
        priceBracket,
        quickFilterText,
        sortBy,
        nowMs,
    ]);

    // Show the soonest upcoming flash-sale end time across loaded deals in the top banner
    const soonestEndMs = isFlashOnly
        ? getSoonestFlashSaleEndMs(filteredProducts, nowMs)
        : null;
    const bannerCountdown = soonestEndMs ? formatRemainingTime(soonestEndMs, nowMs) : null;

    const headingText = search
        ? `Search: "${search}"`
        : isFlashOnly
        ? category
            ? `⚡ Flash Sales — ${category}`
            : '⚡ Flash Sales & Discounts'
        : category || 'Products';

    const toggleFlashUrl = isFlashOnly
        ? category
            ? `/products?category=${encodeURIComponent(category)}`
            : '/products'
        : category
        ? `/products?category=${encodeURIComponent(category)}&flash=true`
        : '/products?flash=true';

    return (
        <div className={styles['wrapper']}>
            <div className={'heading'}>
                <h1>{headingText}</h1>
            </div>
            <Categories/>

            {/* Comprehensive Smart Filter & Sort Command Bar */}
            <div className={styles['filter-panel']}>
                {isFlashOnly && (
                    <div className={styles['flash-active-banner']}>
                        <div className={styles['flash-banner-left']}>
                            <span>
                                ⚡ Showing <strong>Flash Sales &amp; Discounted Products</strong>
                                {category ? ` in ${category}` : ''}
                            </span>
                            {bannerCountdown && (
                                <span className={styles['flash-banner-timer']}>
                                    <span className={styles['flash-banner-timer-lbl']}>
                                        Next deal ends in
                                    </span>
                                    <strong>
                                        {bannerCountdown.days > 0
                                            ? `${bannerCountdown.days}d `
                                            : ''}
                                        {bannerCountdown.hrs}h : {bannerCountdown.mins}m :{' '}
                                        {bannerCountdown.secs}s
                                    </strong>
                                </span>
                            )}
                        </div>
                        <Link to={toggleFlashUrl} className={styles['clear-flash-btn']}>
                            Show All Products ✕
                        </Link>
                    </div>
                )}

                <div className={styles['filter-toolbar-top']}>
                    <div className={styles['filter-chips-group']}>
                        <Link
                            to={toggleFlashUrl}
                            className={`${styles['filter-pill']} ${
                                isFlashOnly ? styles['filter-pill-amber-active'] : styles['filter-pill-amber']
                            }`}
                        >
                            <span>⚡ Flash Sales &amp; Discounts</span>
                        </Link>

                        <button
                            type="button"
                            onClick={() => setOrganicOnly((v) => !v)}
                            className={`${styles['filter-pill']} ${
                                organicOnly ? styles['filter-pill-active'] : ''
                            }`}
                        >
                            <span>🌿 100% Organic</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setTopRatedOnly((v) => !v)}
                            className={`${styles['filter-pill']} ${
                                topRatedOnly ? styles['filter-pill-active'] : ''
                            }`}
                        >
                            <span>★ 4.8+ Top Rated</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setInStockOnly((v) => !v)}
                            className={`${styles['filter-pill']} ${
                                inStockOnly ? styles['filter-pill-active'] : ''
                            }`}
                        >
                            <span>📦 In Stock Only</span>
                        </button>
                    </div>

                    <div className={styles['filter-controls-right']}>
                        <div className={styles['quick-search-box']}>
                            <span className="material-symbols-outlined">search</span>
                            <input
                                type="text"
                                value={quickFilterText}
                                onChange={(e) => setQuickFilterText(e.target.value)}
                                placeholder="Filter by name, brand, or origin..."
                                aria-label="Filter within current products"
                            />
                            {quickFilterText && (
                                <button
                                    type="button"
                                    onClick={() => setQuickFilterText('')}
                                    className={styles['quick-search-clear']}
                                    aria-label="Clear quick filter"
                                >
                                    ✕
                                </button>
                            )}
                        </div>

                        <div className={styles['sort-select-wrap']}>
                            <span className="material-symbols-outlined">swap_vert</span>
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                                className={styles['sort-select']}
                                aria-label="Sort products by"
                            >
                                {SORT_OPTIONS.map((opt) => (
                                    <option key={opt.id} value={opt.id}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                <div className={styles['filter-toolbar-bottom']}>
                    <div className={styles['price-brackets-group']}>
                        <span className={styles['filter-group-label']}>Price Range:</span>
                        {PRICE_BRACKETS.map((b) => (
                            <button
                                key={b.id}
                                type="button"
                                onClick={() => setPriceBracket(b.id)}
                                className={`${styles['price-pill']} ${
                                    priceBracket === b.id ? styles['price-pill-active'] : ''
                                }`}
                            >
                                {b.label}
                            </button>
                        ))}
                    </div>

                    <div className={styles['filter-meta-right']}>
                        <span className={styles['results-count-badge']}>
                            Showing <strong>{filteredProducts.length}</strong> product
                            {filteredProducts.length === 1 ? '' : 's'}
                        </span>
                        {(hasCustomFilters || isFlashOnly) && (
                            <button
                                type="button"
                                onClick={resetCustomFilters}
                                className={styles['reset-filters-btn']}
                            >
                                Reset Filters ✕
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {isPending ? (
                <Loading/>
            ) : (
                <>
                    <div className={styles['products-wrapper']}>
                        {filteredProducts.map((product, i) => (
                            <ProductCard
                                addProductToCart={addProductToCart}
                                key={product.product_id || i}
                                product={product}
                                productsPage={true}
                                showFlashTimer={isFlashOnly || Boolean(product.flash_sale)}
                            />
                        ))}
                    </div>

                    <div ref={loadMoreRef} className={styles['infinite-sentinel']}>
                        {isFetchingNextPage && (
                            <div className={styles['loading-more']}>
                                <span className={styles['spinner']}/>
                                <span>Loading more fresh products...</span>
                            </div>
                        )}
                        {!hasNextPage && filteredProducts.length > 0 && (
                            <div className={styles['end-badge']}>
                                ✓ Showing all {filteredProducts.length} matching products
                            </div>
                        )}
                        {!isPending && filteredProducts.length === 0 && (
                            <div className={styles['end-badge']}>
                                No products found matching your active filters.{' '}
                                {hasCustomFilters && (
                                    <button
                                        type="button"
                                        onClick={resetCustomFilters}
                                        className={styles['inline-reset-link']}
                                    >
                                        Clear filters
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};

export default Products;
