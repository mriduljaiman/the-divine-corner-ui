import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../../../context/AuthContext';
import { productService } from '../../../services/productService';
import { categoryService } from '../../../services/categoryService';
import ImageUpload from '../../../components/ImageUpload';
import { showToast } from '../../../utils/toast';
import { FiPlus, FiSave, FiX, FiStar } from 'react-icons/fi';
import { adminLayout } from '../../../components/admin/AdminLayout';
import { SizeEditor, TemplatePicker, sizePricesForApi } from '../../../components/admin/PosterFields';
import { categoryTree } from '../../../components/admin/ParentCategoryField';

export default function NewProduct() {
  const router = useRouter();
  const { isAdmin, loading: authLoading } = useAuth();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    purchasingPrice: '',
    price: '',
    discountPrice: '',
    stockQuantity: '',
    categoryId: '',
    sku: '',
    brand: '',
    color: '',
    variantGroupId: '',
    sizes: [],
    sizePrices: [],
    displayTemplate: '',
    displayFrames: '',
    featured: false,
    images: []
  });

  useEffect(() => {
    if (!authLoading && !isAdmin()) {
      router.push('/');
      return;
    }
    if (isAdmin()) {
      fetchCategories();
    }
  }, [authLoading, isAdmin]);

  const fetchCategories = async () => {
    try {
      const response = await categoryService.getAllActiveCategories();
      setCategories(response.data);
    } catch (error) {
      console.error('Error fetching categories:', error);
      showToast.error('Failed to load categories');
    }
  };

  const generateSku = async (categoryId) => {
    const cat = categories.find(c => String(c.id) === String(categoryId));
    if (!cat) return;
    const prefix = cat.skuPrefix || cat.name.replace(/[^a-zA-Z]/g, '').substring(0, 3).toUpperCase();
    let next = 1;
    try {
      const res = await productService.searchProducts({ categoryId, size: 1, page: 0 });
      next = (res.data.totalElements || 0) + 1;
    } catch { /* start from 001 */ }
    // Deleted products keep their SKU, so make sure the candidate is actually free
    for (let i = 0; i < 50; i++, next++) {
      const candidate = `${prefix}-${String(next).padStart(3, '0')}`;
      try {
        await productService.getProductBySku(candidate);
      } catch (err) {
        if (err.response?.status === 404) {
          setFormData(prev => ({ ...prev, sku: candidate }));
          return;
        }
        break;
      }
    }
    setFormData(prev => ({ ...prev, sku: '' })); // backend will generate a unique one
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (name === 'categoryId' && value) generateSku(value);
  };

  const handleImageUploadComplete = (results) => {
    const newUrls = results.map(r => r.url);
    setFormData(prev => ({
      ...prev,
      images: [...prev.images, ...newUrls]
    }));
    showToast.success(`${results.length} image(s) uploaded successfully`);
  };

  const handleRemoveImage = (index) => {
    setFormData(prev => ({ ...prev, images: prev.images.filter((_, i) => i !== index) }));
  };

  const handleAddImageUrl = () => {
    const url = prompt('Enter image URL:');
    if (url && url.trim()) {
      setFormData(prev => ({
        ...prev,
        images: [...prev.images, url.trim()]
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const productData = {
        ...formData,
        purchasingPrice: formData.purchasingPrice ? parseFloat(formData.purchasingPrice) : null,
        price: parseFloat(formData.price),
        discountPrice: formData.discountPrice ? parseFloat(formData.discountPrice) : null,
        stockQuantity: parseInt(formData.stockQuantity),
        images: formData.images.length > 0 ? formData.images : [],
        sizePrices: sizePricesForApi(formData.sizePrices),
        displayTemplate: formData.displayTemplate || '',
        displayFrames: formData.displayFrames ? parseInt(formData.displayFrames, 10) : null,
      };

      await productService.createProduct(productData);
      showToast.success('Product created successfully!');
      router.push('/admin/products');
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to create product';
      setError(message);
      showToast.error(message);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="admin-page">
        <div className="container">
          <div className="spinner-fullpage">
            <div className="spinner-content">
              <div className="spinner-icon" style={{ width: 48, height: 48 }}>Loading...</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="container">
        <div className="admin-header">
          <h1>Add New Product</h1>
        </div>

        {error && <div className="message message-error">{error}</div>}

        <form onSubmit={handleSubmit} className="admin-form" style={{ maxWidth: '800px' }}>
          {/* Basic Information */}
          <div className="form-section" style={{ background: 'var(--white)', padding: 'var(--spacing-xl)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--spacing-lg)', boxShadow: 'var(--shadow-sm)' }}>
            <h3 style={{ marginBottom: 'var(--spacing-lg)', color: 'var(--gray-800)' }}>Basic Information</h3>

            <div className="form-group">
              <label>Product Name *</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter product name"
                required
              />
            </div>

            <div className="form-group">
              <label>Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows="4"
                placeholder="e.g. Brass diya for daily puja, 3 inch, pack of 2. Good for Diwali gifting. (Helps Google search)"
              />
            </div>

            <div className="form-group">
              <label>Category *</label>
              <select
                name="categoryId"
                value={formData.categoryId}
                onChange={handleChange}
                required
              >
                <option value="">Select a category</option>
                {categoryTree(categories).map(category => (
                  <option key={category.id} value={category.id}>
                    {'   '.repeat(category.depth)}{category.depth ? '└ ' : ''}{category.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>SKU <span style={{ fontSize: '0.75rem', color: 'var(--gray-400)', fontWeight: 400 }}>(auto-filled on category select)</span></label>
                <input
                  type="text"
                  name="sku"
                  value={formData.sku}
                  onChange={handleChange}
                  placeholder="Select a category to auto-generate"
                />
              </div>

              <div className="form-group">
                <label>Brand</label>
                <input
                  type="text"
                  name="brand"
                  value={formData.brand}
                  onChange={handleChange}
                  placeholder="e.g., Samsung"
                />
              </div>
            </div>
          </div>

          {/* Pricing & Stock */}
          <div className="form-section" style={{ background: 'var(--white)', padding: 'var(--spacing-xl)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--spacing-lg)', boxShadow: 'var(--shadow-sm)' }}>
            <h3 style={{ marginBottom: 'var(--spacing-lg)', color: 'var(--gray-800)' }}>Pricing & Stock</h3>

            <div className="form-row">
              <div className="form-group">
                <label>Purchasing Price / Cost (₹)</label>
                <input
                  type="number"
                  name="purchasingPrice"
                  value={formData.purchasingPrice}
                  onChange={handleChange}
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                />
              </div>

              <div className="form-group">
                <label>Selling Price (₹) *</label>
                <input
                  type="number"
                  name="price"
                  value={formData.price}
                  onChange={handleChange}
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  required
                />
              </div>
            </div>

            {formData.purchasingPrice && formData.price && (
              <div style={{
                background: 'var(--primary-50)',
                border: '1px solid var(--primary-100)',
                borderRadius: 'var(--radius)',
                padding: 'var(--spacing-md)',
                marginBottom: 'var(--spacing-md)',
                display: 'flex',
                gap: 'var(--spacing-xl)',
                flexWrap: 'wrap'
              }}>
                {(() => {
                  const cost = parseFloat(formData.purchasingPrice) || 0;
                  const sell = parseFloat(formData.price) || 0;
                  const margin = sell - cost;
                  const marginPct = sell > 0 ? ((margin / sell) * 100).toFixed(1) : 0;
                  const color = margin < 0 ? 'var(--danger)' : margin === 0 ? 'var(--warning)' : 'var(--success)';
                  return (
                    <>
                      <div>
                        <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)', display: 'block' }}>Margin Amount</span>
                        <strong style={{ color, fontSize: '1.1rem' }}>₹{margin.toFixed(2)}</strong>
                      </div>
                      <div>
                        <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)', display: 'block' }}>Margin %</span>
                        <strong style={{ color, fontSize: '1.1rem' }}>{marginPct}%</strong>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            <div className="form-row">
              <div className="form-group">
                <label>Discount Price (₹)</label>
                <input
                  type="number"
                  name="discountPrice"
                  value={formData.discountPrice}
                  onChange={handleChange}
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                />
              </div>
            </div>

            <div className="form-group">
              <label>Stock Quantity *</label>
              <input
                type="number"
                name="stockQuantity"
                value={formData.stockQuantity}
                onChange={handleChange}
                min="0"
                placeholder="0"
                required
              />
            </div>
          </div>

          {/* Product Images */}
          <div className="form-section" style={{ background: 'var(--white)', padding: 'var(--spacing-xl)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--spacing-lg)', boxShadow: 'var(--shadow-sm)' }}>
            <h3 style={{ marginBottom: 'var(--spacing-lg)', color: 'var(--gray-800)' }}>Product Images</h3>

            <ImageUpload
              multiple={true}
              maxFiles={5}
              existingImages={formData.images.map(url => ({ url }))}
              onUploadComplete={handleImageUploadComplete}
              onRemoveExisting={(index) => handleRemoveImage(index)}
              onUploadError={(error) => showToast.error(error)}
            />

            <div style={{ marginTop: 'var(--spacing-md)' }}>
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="btn btn-ghost btn-sm"
              >
                <FiPlus /> Add Image URL Manually
              </button>
            </div>
          </div>

          {/* Color Variants */}
          <div className="form-section" style={{ background: 'var(--white)', padding: 'var(--spacing-xl)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--spacing-lg)', boxShadow: 'var(--shadow-sm)' }}>
            <h3 style={{ marginBottom: '0.25rem', color: 'var(--gray-800)' }}>Color Variants</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--gray-500)', marginBottom: 'var(--spacing-lg)' }}>
              Link products that are the same design in different colors (like Meesho color swatches).
            </p>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="new-color">Color</label>
                <input
                  id="new-color"
                  type="text"
                  name="color"
                  value={formData.color}
                  onChange={handleChange}
                  placeholder="e.g., Red, Blue, Black"
                />
              </div>

              <div className="form-group">
                <label htmlFor="new-variantGroupId">Variant Group ID</label>
                <input
                  id="new-variantGroupId"
                  type="text"
                  name="variantGroupId"
                  value={formData.variantGroupId}
                  onChange={handleChange}
                  placeholder="Same ID links products as color variants"
                />
                <p style={{ fontSize: '0.8rem', color: 'var(--gray-400)', marginTop: '0.25rem' }}>
                  Give all color variants the same group ID (e.g., <em>floral-kurti-001</em>)
                </p>
              </div>
            </div>
          </div>

          {/* Sizes (with own price per size) */}
          <SizeEditor
            sizes={formData.sizes}
            sizePrices={formData.sizePrices}
            basePrice={formData.discountPrice || formData.price}
            onChange={({ sizes, sizePrices }) => setFormData(prev => ({ ...prev, sizes, sizePrices }))}
          />

          {/* Wall look (poster templates from Customise Display) */}
          <TemplatePicker
            categoryId={formData.categoryId}
            images={formData.images}
            value={formData.displayTemplate}
            frames={formData.displayFrames}
            onChange={({ template, frames }) => setFormData(prev => ({ ...prev, displayTemplate: template, displayFrames: frames }))}
            useDefault
            onDefaults={(np) => setFormData(prev => {
              if ((prev.sizes || []).length > 0) return prev; // the admin already picked sizes
              const list = np.sizePrices.filter(s => s.size && Number(s.price) > 0);
              if (list.length === 0) return prev;
              const first = list[0];
              return {
                ...prev,
                sizes: list.map(s => s.size),
                sizePrices: list.map(s => ({ size: s.size, price: String(s.price), mrp: s.mrp ? String(s.mrp) : '' })),
                // base price follows the first size, so cards and old screens show the same price
                price: prev.price || String(first.mrp || first.price),
                discountPrice: prev.discountPrice || (first.mrp ? String(first.price) : ''),
              };
            })}
          />

          {/* Additional Options */}
          <div className="form-section" style={{ background: 'var(--white)', padding: 'var(--spacing-xl)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--spacing-lg)', boxShadow: 'var(--shadow-sm)' }}>
            <h3 style={{ marginBottom: 'var(--spacing-lg)', color: 'var(--gray-800)' }}>Additional Options</h3>

            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-sm)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  name="featured"
                  checked={formData.featured}
                  onChange={handleChange}
                  style={{ width: '20px', height: '20px', accentColor: 'var(--primary)' }}
                />
                <FiStar style={{ color: formData.featured ? 'var(--warning)' : 'var(--gray-400)' }} />
                <span>Mark as Featured Product</span>
              </label>
              <p style={{ fontSize: '0.875rem', color: 'var(--gray-500)', marginTop: 'var(--spacing-xs)', marginLeft: '28px' }}>
                Featured products appear on the home page
              </p>
            </div>
          </div>

          {/* Form Actions */}
          <div className="form-actions" style={{ display: 'flex', gap: 'var(--spacing-md)', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => router.push('/admin/products')}
              className="btn btn-secondary"
            >
              <FiX /> Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              <FiSave /> {loading ? 'Creating...' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

NewProduct.getLayout = adminLayout('Add Product');
