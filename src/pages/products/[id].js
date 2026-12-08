import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { productService } from '../../services/productService';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { showToast } from '../../utils/toast';
import { cloudinaryPad } from '../../utils/cloudinary';
import Seo from '../../components/Seo';
import { SHOP } from '../../config/shop';
import { RETURN_POLICY, SHIPPING } from '../../config/policy';
import { serverGet, publicProduct } from '../../utils/serverApi';
import { productPath, productIdFromParam, categoryPath } from '../../utils/urls';
import ProductCard, { priceInfo } from '../../components/ProductCard';
import PosterScene, { sceneArt } from '../../components/poster/PosterScene';
import SizeChart from '../../components/poster/SizeChart';
import PromoPopup from '../../components/poster/PromoPopup';
import { themeVars, PosterNav, OfferCards, TrustCards, ProductNote } from '../../components/poster/PosterBlocks';
import { usePosterDisplay, useCategories } from '../../components/poster/usePoster';
import { withDefaults } from '../../utils/display';
import { canBuy, maxQty } from '../../utils/stock';
import {
  FiShoppingCart, FiArrowLeft, FiStar, FiPackage,
  FiTag, FiLoader, FiImage, FiCheck, FiMinus, FiPlus, FiCamera
} from 'react-icons/fi';

// camera view: its code is fetched only when a customer taps the button
const loadWallView = () => import('../../components/poster/LiveWallView');
const LiveWallView = dynamic(loadWallView, { ssr: false });

export default function ProductDetail({ initialProduct, posterDisplay }) {
  const router = useRouter();
  const id = router.query.id && productIdFromParam(router.query.id);
  const { addToCart } = useCart();
  const { isAuthenticated } = useAuth();

  const [product, setProduct] = useState(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const [adding, setAdding] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState('');
  const [activeImage, setActiveImage] = useState(0);
  const [imageError, setImageError] = useState({});
  const [related, setRelated] = useState([]);
  const [wallOpen, setWallOpen] = useState(false);

  const display = usePosterDisplay(posterDisplay, product?.category?.id);
  const poster = display?.config ? withDefaults(display.config, display.categoryName) : null;
  const categories = useCategories();

  // posters: pick the first size so the price of that size shows right away
  useEffect(() => {
    if (poster?.productPage?.preselectFirstSize && product?.sizes?.length > 0 && !selectedSize) {
      setSelectedSize(product.sizes[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, !!poster]);

  // "You may also like": more from the same category
  useEffect(() => {
    setRelated([]);
    if (!product?.category?.id || !poster?.productPage?.showRelated) return;
    productService.searchProducts({ categoryId: product.category.id, size: 13, includeSub: false })
      .then(r => setRelated((r.data?.content || []).filter(p => p.id !== product.id).slice(0, 12)))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, poster?.productPage?.showRelated]);

  useEffect(() => {
    // server already rendered this product (SEO); refetch only on client-side id changes
    if (id && id !== initialProduct?.id) fetchProduct(id);
    else if (initialProduct) setProduct(initialProduct);
  }, [id, initialProduct]);

  const fetchProduct = async (productId) => {
    try {
      setLoading(true);
      const res = await productService.getProductById(productId);
      setProduct(res.data);
      setActiveImage(0);
      setQuantity(1);
      setSelectedSize('');
      setImageError({});
    } catch {
      showToast.error('Product not found');
      router.push('/products');
    } finally {
      setLoading(false);
    }
  };

  const handleVariantSelect = async (variantId) => {
    if (variantId === product?.id?.toString()) return;
    try {
      const res = await productService.getProductById(variantId);
      setProduct(res.data);
      setActiveImage(0);
      setQuantity(1);
      setSelectedSize('');
      setImageError({});
      router.replace(productPath(res.data), undefined, { shallow: true });
    } catch {
      router.push(`/products/${variantId}`);
    }
  };

  const handleAddToCart = async () => {
    if (!isAuthenticated()) {
      showToast.warning('Please login to add items to cart');
      router.push(`/auth/login?redirect=${encodeURIComponent(router.asPath)}`);
      return;
    }
    if (!canBuy(product)) {
      showToast.error('This product is out of stock');
      return;
    }
    if (product.sizes && product.sizes.length > 0 && !selectedSize) {
      showToast.error('Please select a size');
      return;
    }
    try {
      setAdding(true);
      await addToCart(product.id, quantity, null, selectedSize || null);
      showToast.addedToCart(product.name);
    } catch (err) {
      showToast.error(err.response?.data?.message || 'Failed to add to cart');
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return (
      <div className="pd-loading">
        <div className="pd-loading-inner">
          <FiLoader className="spin" size={40} />
          <p>Loading product...</p>
        </div>
        <style jsx>{`
          .pd-loading { display: flex; align-items: center; justify-content: center; min-height: 60vh; }
          .pd-loading-inner { text-align: center; color: var(--gray-500); }
          .pd-loading-inner p { margin-top: 1rem; font-size: 1rem; }
          .spin { animation: spin 1s linear infinite; }
          @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        `}</style>
      </div>
    );
  }

  if (!product) return null;

  // price of the chosen size (size prices), else the lowest price ("From")
  const sizePrice = (product.sizePrices || []).find(sp => sp.size === selectedSize);
  const base = priceInfo(product);
  const chosen = sizePrice
    ? { price: Number(sizePrice.price), mrp: sizePrice.mrp && Number(sizePrice.mrp) > Number(sizePrice.price) ? Number(sizePrice.mrp) : null, from: false }
    : selectedSize ? { price: Number(product.discountPrice || product.price), mrp: product.discountPrice ? Number(product.price) : null, from: false }
      : base;
  const hasDiscount = !!chosen.mrp;
  const displayPrice = chosen.price;
  const discountPercent = hasDiscount ? Math.round(((chosen.mrp - chosen.price) / chosen.mrp) * 100) : 0;
  const priceOfSize = (size) => {
    const sp = (product.sizePrices || []).find(x => x.size === size);
    return sp ? Number(sp.price) : null;
  };
  const images = product.images && product.images.length > 0 ? product.images : [];
  const inStock = canBuy(product);
  const qtyMax = maxQty(product);
  // frame 2..n photos (multi-frame wall look): drawn in the frames and shown in the gallery
  const scene = sceneArt(product, images);
  const gallery = [...images, ...(product.frameImages || []).filter(u => u && !images.includes(u))];

  // gallery: wall template look first, then the photos, then the size chart (poster store)
  const chartOn = poster?.sizeChart?.enabled && (poster.sizeChart.image || (product.sizes || []).length > 0);
  const slides = [
    ...(product.display ? [{ type: 'scene' }] : []),
    ...gallery.map((url, i) => ({ type: 'img', url, i })),
    ...(chartOn ? [{ type: 'chart' }] : []),
  ];
  const slide = slides[activeImage] || slides[0];
  const liveOn = !!poster && poster.liveView?.enabled !== false && images.length > 0;

  const fmt = (n) => Number(n).toLocaleString('en-IN');

  return (
    <div className={`pd-page ${poster ? 'is-poster' : ''}`} style={poster ? themeVars(poster.theme) : undefined}>
      <ProductSeo product={product} images={images} price={displayPrice} inStock={inStock} />
      {poster && <PosterNav display={{ ...display, config: poster }} categories={categories} />}
      <div className="container">
        {/* Breadcrumb */}
        <nav className="pd-breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href="/products">Products</Link>
          {product.category?.name && (
            <>
              <span>/</span>
              <Link href={categoryPath(product.category)}>{product.category.name}</Link>
            </>
          )}
          <span>/</span>
          <span className="pd-breadcrumb-current">{product.name}</span>
        </nav>

        <div className="pd-layout">
          {/* Image Gallery */}
          <div className="pd-gallery">
            <div className={`pd-main-image ${slide && slide.type !== 'img' ? 'flush' : ''}`}>
              {slide?.type === 'scene' ? (
                <PosterScene look={scene.look} images={scene.art} alt={product.name} ratio={1} quality="large" />
              ) : slide?.type === 'chart' ? (
                <SizeChart chart={poster.sizeChart} sizes={poster.sizeChart.image ? [] : product.sizes} ratio={1} />
              ) : slide && !imageError[slide.i] ? (
                <img
                  src={cloudinaryPad(slide.url, 720, 960)}
                  alt={product.name}
                  onError={() => setImageError(prev => ({ ...prev, [slide.i]: true }))}
                />
              ) : (
                <div className="pd-no-image">
                  <FiImage size={64} />
                  <span>No Image</span>
                </div>
              )}

              {/* Badges */}
              <div className="pd-badges">
                {product.featured && <span className="badge badge-featured"><FiStar size={12} /> Featured</span>}
                {hasDiscount && discountPercent > 0 && (
                  <span className="badge badge-discount">{discountPercent}% Discount</span>
                )}
                {!inStock && <span className="badge badge-out-of-stock">Out of Stock</span>}
              </div>
            </div>

            {slides.length > 1 && (
              <div className="pd-thumbnails">
                {slides.map((sl, k) => (
                  <button
                    key={k}
                    className={`pd-thumb ${k === activeImage ? 'active' : ''}`}
                    onClick={() => setActiveImage(k)}
                    aria-label={sl.type === 'scene' ? 'On the wall' : sl.type === 'chart' ? 'Size chart' : `Photo ${sl.i + 1}`}
                  >
                    {sl.type === 'scene' ? (
                      <PosterScene look={scene.look} images={scene.art} alt="" ratio={1} quality="thumb" />
                    ) : sl.type === 'chart' ? (
                      <div className="pd-thumb-chart">📏<small>Size</small></div>
                    ) : !imageError[sl.i] ? (
                      <img src={cloudinaryPad(sl.url, 200, 267)} alt={`${product.name} ${sl.i + 1}`} onError={() => setImageError(prev => ({ ...prev, [sl.i]: true }))} />
                    ) : (
                      <div className="pd-thumb-placeholder"><FiImage /></div>
                    )}
                  </button>
                ))}
              </div>
            )}

            {liveOn && (
              <button type="button" className="pd-wall-btn" onClick={() => setWallOpen(true)}
                onPointerEnter={loadWallView} onTouchStart={loadWallView}>
                <FiCamera size={18} />
                {product.display?.layout === 'table' ? (poster.liveView?.tableText || 'View on your table') : (poster.liveView?.wallText || 'View on your wall')}
              </button>
            )}
          </div>

          {/* Product Info */}
          <div className="pd-info">
            {product.category?.name && (
              <Link href={categoryPath(product.category)} className="pd-category">
                {product.category.name}
              </Link>
            )}

            <h1 className="pd-title">{product.name}</h1>

            {product.brand && (
              <p className="pd-brand">Brand: <strong>{product.brand}</strong></p>
            )}

            {/* Color Variants — image cards, selectable without page reload */}
            {product.color && product.variants && product.variants.length > 0 && (
              <div className="pd-variants">
                <p className="pd-variants-label">
                  {product.display ? 'Look' : 'Colour'}: <strong>{product.color}</strong>
                </p>
                <div className="pd-variant-cards">
                  {/* Current product card — always selected */}
                  <div className="pd-variant-card pd-variant-card-active">
                    <div className="pd-variant-card-img">
                      {product.display
                        ? <PosterScene look={scene.look} images={scene.art} alt={product.color} ratio={1} quality="thumb" />
                        : <img src={cloudinaryPad(product.images?.[0], 200, 200)} alt={product.color} />}
                    </div>
                    <p className="pd-variant-price">
                      ₹{Number(product.discountPrice || product.price).toLocaleString('en-IN')}
                    </p>
                    {product.discountPrice && (
                      <p className="pd-variant-mrp">
                        ₹{Number(product.price).toLocaleString('en-IN')}
                      </p>
                    )}
                  </div>
                  {/* Other variants */}
                  {product.variants.map(v => (
                    <button
                      key={v.id}
                      type="button"
                      className="pd-variant-card"
                      onClick={() => handleVariantSelect(String(v.id))}
                    >
                      <div className="pd-variant-card-img">
                        {v.display
                          ? <PosterScene {...(({ look, art }) => ({ look, images: art }))(sceneArt({ display: v.display, frameImages: v.frameImages }, [v.thumbnail]))} alt={v.color || ''} ratio={1} quality="thumb" />
                          : <img src={cloudinaryPad(v.thumbnail, 200, 200)} alt={v.color || ''} />}
                      </div>
                      <p className="pd-variant-price">
                        ₹{Number(v.discountPrice || v.price).toLocaleString('en-IN')}
                      </p>
                      {v.discountPrice && (
                        <p className="pd-variant-mrp">
                          ₹{Number(v.price).toLocaleString('en-IN')}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Rating (only when there are real reviews) */}
            {product.reviewCount > 0 && (
              <div className="pd-rating">
                {[...Array(5)].map((_, i) => (
                  <FiStar key={i} className={i < Math.round(product.rating || 0) ? 'star-filled' : 'star-empty'} size={16} />
                ))}
                <span className="pd-rating-count">
                  {Number(product.rating || 0).toFixed(1)} ({product.reviewCount} review{product.reviewCount === 1 ? '' : 's'})
                </span>
              </div>
            )}

            {/* Price */}
            <div className="pd-price-block">
              <span className="pd-price">{chosen.from ? <small className="pd-from">From </small> : null}₹{fmt(displayPrice)}</span>
              {hasDiscount && (
                <>
                  <span className="pd-original-price">₹{fmt(chosen.mrp)}</span>
                  <span className="pd-discount-tag">Save {discountPercent}%</span>
                </>
              )}
            </div>

            {/* Stock */}
            <div className={`pd-stock ${inStock ? 'in-stock' : 'out-of-stock'}`}>
              {inStock ? (
                <><FiCheck size={14} /> In Stock</>
              ) : (
                <><FiPackage size={14} /> Out of Stock</>
              )}
            </div>

            {/* Size Selector */}
            {product.sizes && product.sizes.length > 0 && (
              <div className="pd-size-wrap">
                <label className="pd-size-label">Size</label>
                <div className="pd-size-options">
                  {product.sizes.map(size => (
                    <button
                      key={size}
                      type="button"
                      className={`pd-size-btn ${selectedSize === size ? 'active' : ''}`}
                      onClick={() => setSelectedSize(size)}
                    >
                      {size}
                      {priceOfSize(size) != null && <small className="pd-size-price">₹{fmt(priceOfSize(size))}</small>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity */}
            {inStock && (
              <div className="pd-quantity">
                <label>Quantity</label>
                <div className="pd-qty-controls">
                  <button
                    onClick={() => setQuantity(q => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="pd-qty-btn"
                  >
                    <FiMinus size={14} />
                  </button>
                  <span className="pd-qty-value">{quantity}</span>
                  <button
                    onClick={() => setQuantity(q => Math.min(qtyMax, q + 1))}
                    disabled={quantity >= qtyMax}
                    className="pd-qty-btn"
                  >
                    <FiPlus size={14} />
                  </button>
                </div>
                {product.madeToOrder && <small className="pd-qty-note">Printed fresh for your order · up to {qtyMax} per order</small>}
              </div>
            )}

            {poster && <OfferCards config={poster} compact />}

            {/* Add to Cart */}
            <button
              className={`pd-add-btn ${adding ? 'loading' : ''}`}
              onClick={handleAddToCart}
              disabled={adding || !inStock}
            >
              {adding ? (
                <><FiLoader className="spin" size={18} /> Adding to Cart...</>
              ) : (
                <><FiShoppingCart size={18} /> {inStock ? 'Add to Cart' : 'Out of Stock'}</>
              )}
            </button>

            {/* Meta Info */}
            <div className="pd-meta">
              {product.sku && (
                <div className="pd-meta-row">
                  <span className="pd-meta-label"><FiTag size={13} /> SKU</span>
                  <span className="pd-meta-value">{product.sku}</span>
                </div>
              )}
              {product.category?.name && (
                <div className="pd-meta-row">
                  <span className="pd-meta-label">Category</span>
                  <span className="pd-meta-value">{product.category.name}</span>
                </div>
              )}
            </div>

            {poster && <ProductNote note={poster.productNote} />}

            {/* Description */}
            {product.description && (
              <div className="pd-description">
                <h3>Description</h3>
                <p>{product.description}</p>
              </div>
            )}
          </div>
        </div>

        {poster && related.length > 0 && (
          <section className="pd-related">
            <h2>{poster.productPage?.relatedHeading || 'You may also like'}</h2>
            <div className="meesho-grid">
              {related.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>
        )}

        {/* Back Button */}
        <div className="pd-back">
          <button onClick={() => router.back()} className="btn btn-ghost">
            <FiArrowLeft /> Back
          </button>
        </div>
      </div>

      {poster && <TrustCards trust={poster.trust} />}
      <PromoPopup page="product" categoryId={product.category?.id} />
      {wallOpen && liveOn && (
        <LiveWallView
          look={scene.look}
          images={scene.art}
          name={product.name}
          sizes={product.sizes || []}
          size={selectedSize}
          onSize={setSelectedSize}
          priceOf={priceOfSize}
          onAdd={inStock ? handleAddToCart : undefined}
          adding={adding}
          texts={poster.liveView}
          accent={poster.theme?.accent}
          onClose={() => setWallOpen(false)}
        />
      )}

      <style jsx>{`
        .pd-page { padding: 2rem 0 4rem; }
        .pd-page.is-poster { padding-top: 0; background: var(--pz-bg); }
        .pd-page.is-poster .container { padding-top: 1.25rem; }
        .is-poster .pd-title { font-family: var(--pz-head); }
        .is-poster .pd-size-btn.active { background: var(--pz-text); border-color: var(--pz-text); }
        .is-poster .pd-add-btn { background: var(--pz-accent); box-shadow: none; }
        .is-poster :global(.meesho-add-btn) { background: var(--pz-text); }
        .pd-main-image.flush { padding: 0; }
        .pd-from { font-size: 0.55em; font-weight: 600; color: var(--gray-500); }
        .pd-size-btn { display: inline-flex; flex-direction: column; align-items: center; line-height: 1.2; }
        .pd-size-price { font-size: 0.72rem; font-weight: 500; opacity: 0.8; }
        .pd-wall-btn { margin-top: 12px; width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          height: 46px; border-radius: 12px; cursor: pointer; font-weight: 700; font-size: 0.95rem;
          border: 1.5px solid var(--pz-accent, var(--primary)); color: var(--pz-accent, var(--primary)); background: #fff; }
        .pd-wall-btn:hover { background: color-mix(in srgb, var(--pz-accent, #7a2e3a) 8%, #fff); }
        .pd-thumb-chart { width: 100%; height: 100%; display: grid; place-items: center; align-content: center; font-size: 1.3rem; background: #f6f1ea; }
        .pd-thumb-chart small { font-size: 0.65rem; font-weight: 700; color: #5a3b26; }
        .pd-related { margin-top: 2rem; }
        .pd-related h2 { font-family: var(--pz-head, inherit); font-size: 1.35rem; margin-bottom: 1rem; text-align: center; }

        .pd-breadcrumb {
          display: flex; align-items: center; gap: 0.5rem;
          font-size: 0.875rem; color: var(--gray-500);
          margin-bottom: 2rem; flex-wrap: wrap;
        }
        .pd-breadcrumb a { color: var(--primary); }
        .pd-breadcrumb a:hover { text-decoration: underline; }
        .pd-breadcrumb-current { color: var(--gray-700); font-weight: 500; }

        .pd-layout {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 3rem;
          align-items: start;
          margin-bottom: 2rem;
        }

        .pd-main-image {
          position: relative;
          aspect-ratio: 1;
          border-radius: var(--radius-lg);
          overflow: hidden;
          background: #fff;
          border: 1px solid var(--gray-200);
          padding: 8px;
          box-sizing: border-box;
        }
        .pd-main-image img {
          width: 100%; height: 100%; object-fit: contain; display: block;
        }
        .pd-no-image {
          width: 100%; height: 100%;
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          color: var(--gray-400); gap: 1rem;
        }

        .pd-badges {
          position: absolute; top: 1rem; left: 1rem;
          display: flex; flex-direction: column; gap: 0.5rem;
        }

        .pd-thumbnails {
          display: flex; gap: 0.75rem; margin-top: 1rem;
          flex-wrap: wrap;
        }
        .pd-thumb {
          width: 72px; height: 72px;
          border-radius: var(--radius);
          overflow: hidden;
          border: 2px solid var(--gray-200);
          cursor: pointer;
          transition: border-color 0.2s;
          background: var(--gray-100);
          padding: 0;
        }
        .pd-thumb.active { border-color: var(--primary); }
        .pd-thumb img { width: 100%; height: 100%; object-fit: contain; }
        .pd-thumb-placeholder {
          width: 100%; height: 100%;
          display: flex; align-items: center; justify-content: center;
          color: var(--gray-400);
        }

        .pd-category {
          display: inline-block;
          font-size: 0.75rem; font-weight: 600;
          color: var(--primary); text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 0.5rem;
        }
        .pd-category:hover { text-decoration: underline; }

        .pd-title {
          font-size: 1.75rem; font-weight: 700;
          color: var(--gray-900); line-height: 1.3;
          margin-bottom: 0.5rem;
        }

        .pd-brand {
          font-size: 0.9375rem; color: var(--gray-500);
          margin-bottom: 0.75rem;
        }

        .pd-rating {
          display: flex; align-items: center; gap: 0.25rem;
          margin-bottom: 1.25rem;
        }
        .pd-rating-count { font-size: 0.875rem; color: var(--gray-500); margin-left: 0.5rem; }

        .pd-price-block {
          display: flex; align-items: center; gap: 1rem;
          flex-wrap: wrap;
          margin-bottom: 1rem;
        }
        .pd-price { font-size: 2rem; font-weight: 800; color: var(--gray-900); }
        .pd-original-price {
          font-size: 1.125rem; color: var(--gray-400);
          text-decoration: line-through;
        }
        .pd-discount-tag {
          padding: 4px 10px;
          background: #fef2f2; color: var(--danger);
          border-radius: var(--radius-full);
          font-size: 0.8125rem; font-weight: 600;
        }

        .pd-stock {
          display: inline-flex; align-items: center; gap: 0.4rem;
          font-size: 0.9rem; font-weight: 600;
          padding: 6px 14px; border-radius: var(--radius-full);
          margin-bottom: 1.5rem;
        }
        .pd-stock.in-stock { background: #f0fdf4; color: var(--success-dark); }
        .pd-stock.out-of-stock { background: #fef2f2; color: var(--danger); }

        .pd-size-wrap { margin-bottom: 1.25rem; }
        .pd-size-label {
          display: block; font-size: 0.85rem; font-weight: 600;
          color: var(--gray-700); margin-bottom: 0.5rem;
        }
        .pd-size-options { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .pd-size-btn {
          min-width: 44px; padding: 6px 12px;
          border: 1.5px solid var(--gray-300);
          border-radius: var(--radius); background: #fff;
          font-size: 0.85rem; font-weight: 500; cursor: pointer;
          transition: all 0.15s;
        }
        .pd-size-btn:hover { border-color: var(--primary); color: var(--primary); }
        .pd-size-btn.active {
          border-color: var(--primary); background: var(--primary);
          color: #fff; font-weight: 600;
        }

        .pd-quantity { margin-bottom: 1.5rem; }
        .pd-qty-note { display: block; margin-top: 6px; font-size: 0.78rem; color: #6b7280; }
        .pd-quantity label {
          display: block; font-size: 0.875rem;
          font-weight: 500; color: var(--gray-700);
          margin-bottom: 0.5rem;
        }
        .pd-qty-controls {
          display: inline-flex; align-items: center;
          border: 2px solid var(--gray-200); border-radius: var(--radius);
          overflow: hidden;
        }
        .pd-qty-btn {
          width: 40px; height: 40px;
          display: flex; align-items: center; justify-content: center;
          background: var(--gray-50); border: none;
          cursor: pointer; transition: background 0.15s;
        }
        .pd-qty-btn:hover:not(:disabled) { background: var(--gray-200); }
        .pd-qty-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .pd-qty-value {
          min-width: 48px; text-align: center;
          font-weight: 600; font-size: 1rem;
        }

        .pd-add-btn {
          display: flex; align-items: center; justify-content: center;
          gap: 0.625rem;
          width: 100%; padding: 1rem;
          font-size: 1rem; font-weight: 700;
          color: white;
          background: var(--primary-gradient);
          border: none; border-radius: var(--radius-md);
          cursor: pointer;
          transition: all 0.2s;
          box-shadow: var(--shadow-primary);
          margin-bottom: 1.5rem;
        }
        .pd-add-btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(99,102,241,0.45);
        }
        .pd-add-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
        .pd-add-btn .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

        .pd-meta {
          border-top: 1px solid var(--gray-200);
          border-bottom: 1px solid var(--gray-200);
          padding: 1rem 0; margin-bottom: 1.5rem;
        }
        .pd-meta-row {
          display: flex; justify-content: space-between;
          padding: 0.375rem 0; font-size: 0.9rem;
        }
        .pd-meta-label { color: var(--gray-500); display: flex; align-items: center; gap: 0.375rem; }
        .pd-meta-value { font-weight: 500; color: var(--gray-800); }

        .pd-description { }
        .pd-description h3 {
          font-size: 1.125rem; font-weight: 600;
          color: var(--gray-800); margin-bottom: 0.75rem;
        }
        .pd-description p {
          font-size: 0.9375rem; line-height: 1.75;
          color: var(--gray-600); white-space: pre-wrap;
        }

        .pd-variants { margin-bottom: 1.25rem; }
        .pd-variants-label {
          font-size: 0.875rem; color: var(--gray-600);
          margin-bottom: 0.75rem;
        }
        .pd-variant-cards { display: flex; gap: 10px; flex-wrap: wrap; }
        .pd-variant-card {
          width: 108px;
          border: 2px solid var(--gray-200);
          border-radius: var(--radius-lg);
          overflow: hidden;
          cursor: pointer;
          background: #fff;
          padding: 0;
          text-align: center;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .pd-variant-card:hover { border-color: var(--primary); }
        .pd-variant-card-active {
          border-color: var(--primary);
          box-shadow: 0 0 0 2px var(--primary);
        }
        .pd-variant-card-img {
          width: 100%; aspect-ratio: 1;
          overflow: hidden; background: #f8f8f8;
        }
        .pd-variant-card-img img { width: 100%; height: 100%; object-fit: contain; display: block; }
        .pd-variant-price {
          font-size: 0.8rem; font-weight: 700; color: #111;
          margin: 5px 4px 1px; line-height: 1.2;
        }
        .pd-variant-mrp {
          font-size: 0.72rem; color: var(--gray-400);
          text-decoration: line-through; margin: 0 4px 6px;
        }

        .pd-back { margin-top: 2rem; }

        @media (max-width: 768px) {
          .pd-layout { grid-template-columns: 1fr; gap: 1.5rem; }
          .pd-title { font-size: 1.375rem; }
          .pd-price { font-size: 1.5rem; }
          .pd-page { padding: 1rem 0 3rem; }
          .pd-breadcrumb { font-size: 0.8125rem; }
        }

        @media (max-width: 480px) {
          .pd-thumbnails { gap: 0.5rem; }
          .pd-thumb { width: 56px; height: 56px; }
        }
      `}</style>
    </div>
  );
}

function ProductSeo({ product, images, price, inStock }) {
  const desc = (product.description || '').replace(/\s+/g, ' ').trim();
  const where = `${SHOP.name}, Kanak Vrindavan, Jaipur`;
  const description = `${product.name}${product.category?.name ? ` – ${product.category.name}` : ''} at ₹${Number(price).toLocaleString('en-IN')}. ${desc ? `${desc.slice(0, 90)}. ` : ''}Buy online with cash on delivery or visit ${where}.`;
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: images,
    description: desc || product.name,
    sku: product.sku || undefined,
    brand: { '@type': 'Brand', name: product.brand || SHOP.name },
    category: product.category?.name,
    offers: {
      '@type': 'Offer',
      url: `${SHOP.url}${productPath(product)}`,
      priceCurrency: 'INR',
      price: Number(price),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': `${SHOP.url}/#store` },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: { '@type': 'MonetaryAmount', value: Number(price) >= SHIPPING.freeAbove ? 0 : SHIPPING.charge, currency: 'INR' },
        shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'IN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: RETURN_POLICY.days,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn',
        merchantReturnLink: `${SHOP.url}/return-policy`,
      },
    },
  };
  return (
    <Seo title={`${product.name} | Buy in Jaipur – ${SHOP.name}`} description={description}
      image={images[0]} path={productPath(product)} type="product" jsonLd={[schema]} />
  );
}

export async function getStaticPaths() {
  // pages are built on first visit and then cached (ISR)
  return { paths: [], fallback: 'blocking' };
}

export async function getStaticProps({ params }) {
  const r = await serverGet(`/products/${productIdFromParam(params.id)}`);
  if (r.status === 404 || r.status === 400 || (r.ok && r.data?.active === false)) return { notFound: true, revalidate: 300 };
  // old /products/<uuid> links (and renamed products) move to the keyword URL
  if (r.ok && `/products/${params.id}` !== productPath(r.data)) {
    return { redirect: { destination: productPath(r.data), permanent: true }, revalidate: 600 };
  }
  // poster store (Customise Display) settings for the product's category
  let posterDisplay = null;
  if (r.ok && r.data?.category?.id) {
    const d = await serverGet(`/categories/${r.data.category.id}/display`);
    if (d.ok && d.data?.config) posterDisplay = d.data;
  }
  // backend unreachable: still render, the client fetches as before
  return { props: { initialProduct: r.ok ? publicProduct(r.data) : null, posterDisplay }, revalidate: r.ok ? 600 : 30 };
}
