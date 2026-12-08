import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/router';
import { useCart } from '../context/CartContext';
import { showToast } from '../utils/toast';
import { FiHeart, FiLoader } from 'react-icons/fi';
import { cloudinaryPad } from '../utils/cloudinary';
import { productPath } from '../utils/urls';
import PosterScene, { sceneArt } from './poster/PosterScene';
import { canBuy } from '../utils/stock';

/** Lowest price and its MRP: a product with size prices shows "From ₹X". */
export function priceInfo(product) {
  const sp = (product.sizePrices || []).filter(s => Number(s.price) > 0);
  const base = Number(product.discountPrice || product.price);
  const sized = new Set(sp.map(s => s.size));
  const unsized = (product.sizes || []).some(s => !sized.has(s));
  const options = sp.map(s => ({ price: Number(s.price), mrp: Number(s.mrp || 0) || null }));
  if (sp.length === 0 || unsized) options.push({ price: base, mrp: product.discountPrice ? Number(product.price) : null });
  const best = options.reduce((a, b) => (b.price < a.price ? b : a));
  const prices = new Set(options.map(o => o.price));
  return { price: best.price, mrp: best.mrp && best.mrp > best.price ? best.mrp : null, from: prices.size > 1 };
}

const ProductCard = ({ product }) => {
  const router = useRouter();
  const { addToCart } = useCart();
  const [adding, setAdding] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);

  const handleAddToCart = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!canBuy(product)) {
      showToast.error('This product is out of stock');
      return;
    }
    // Size has to be picked on the product page
    if (product.sizes && product.sizes.length > 0) {
      router.push(productPath(product));
      return;
    }
    try {
      setAdding(true);
      await addToCart(product.id, 1, { name: product.name, price: product.price, images: product.images });
      showToast.addedToCart(product.name);
    } catch (error) {
      showToast.error(error.response?.data?.message || 'Failed to add to cart');
    } finally {
      setAdding(false);
    }
  };

  const info = priceInfo(product);
  const displayPrice = info.price;
  const hasDiscount = !!info.mrp;
  const discountPercent = hasDiscount
    ? Math.round(((info.mrp - info.price) / info.mrp) * 100)
    : 0;

  const imageUrl = product.images && product.images.length > 0
    ? cloudinaryPad(product.images[0], 400, 533)
    : null;

  return (
    <div className="meesho-card">
      <Link href={productPath(product)} className="meesho-card-link">
        {/* Image */}
        <div className="meesho-img-wrap">
          {product.display ? (
            <PosterScene {...(({ look, art }) => ({ look, images: art }))(sceneArt(product))} alt={product.name} ratio={0.75} />
          ) : imageUrl && !imageError ? (
            <img
              src={imageUrl}
              alt={product.name}
              className="meesho-img"
              onError={() => setImageError(true)}
              loading="lazy"
              decoding="async"
              width={400}
              height={533}
            />
          ) : (
            <div className="meesho-no-img">
              <span>No Image</span>
            </div>
          )}

          {/* Wishlist heart */}
          <button
            className={`meesho-wishlist-btn ${wishlisted ? 'active' : ''}`}
            aria-label="Wishlist"
            onClick={(e) => { e.preventDefault(); setWishlisted(w => !w); }}
          >
            <FiHeart size={15} />
          </button>

          {/* Out of stock overlay */}
          {!canBuy(product) && (
            <div className="meesho-oos">Out of Stock</div>
          )}

          {/* Discount badge on image */}
          {hasDiscount && discountPercent >= 5 && (
            <span className="meesho-discount-badge">{discountPercent}% off</span>
          )}
        </div>

        {/* Info */}
        <div className="meesho-info">
          <p className="meesho-name">{product.name}</p>
          <div className="meesho-price-row">
            <span className="meesho-price">{info.from ? 'From ' : ''}₹{displayPrice?.toLocaleString('en-IN')}</span>
            {hasDiscount && (
              <>
                <span className="meesho-mrp">₹{info.mrp?.toLocaleString('en-IN')}</span>
                <span className="meesho-off">{discountPercent}% off</span>
              </>
            )}
          </div>
        </div>
      </Link>

      {/* Add to Cart */}
      <button
        className="meesho-add-btn"
        onClick={handleAddToCart}
        disabled={adding || !canBuy(product)}
      >
        {adding && <FiLoader size={12} className="spin" />}
        {adding ? 'Adding...' : 'Add to cart'}
      </button>
    </div>
  );
};

export default ProductCard;
