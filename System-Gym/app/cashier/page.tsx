'use client';
import React, { useState } from 'react';
import api from '../../lib/axios';
import { useFastQuery } from '../../lib/swr';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatCurrencyLabel, translateApiText } from '../../lib/i18n';
import TopHeader from '../../components/TopHeader';
import ConfirmModal from '../../components/ConfirmModal';
import {
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Pencil,
  Plus,
  Search,
  Receipt,
} from 'lucide-react';

const BASE_CATEGORIES = ['كل المنتجات', 'ملابس رياضية', 'كرياتين', 'بروتين', 'بروتين بار', 'شيك بروتين', 'شيكر', 'سبلمينت', 'عام'];
const API_BASE = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:5000';
const emptyForm = { name: '', category: 'بروتين', price: '', costPrice: '', stock: '', imageUrl: '' };

interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

type PaymentMethod = 'cash' | 'card' | 'wallet';

const Cashier = () => {
  const { cashier } = useAuth();
  const { lang, dir, isAr, pick } = useLanguage();
  const currency = formatCurrencyLabel(lang);
  const dateLocale = lang === 'ar' ? 'ar-EG' : 'en-US';
  const [activeCategory, setActiveCategory] = useState('كل المنتجات');
  const [search, setSearch] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [discount, setDiscount] = useState(0);
  const [selectedMemberId, setSelectedMemberId] = useState('');

  const prodParams = new URLSearchParams();
  if (activeCategory !== 'كل المنتجات') prodParams.set('category', activeCategory);
  if (search) prodParams.set('search', search);
  const prodUrl = `/products${prodParams.toString() ? `?${prodParams.toString()}` : ''}`;

  const { data: prodsData, mutate: mutateProducts } = useFastQuery(prodUrl);
  const { data: membersData } = useFastQuery('/members');
  const { data: todaySalesData, mutate: mutateSales } = useFastQuery('/sales?date=today');

  const products: any[] = Array.isArray(prodsData) ? prodsData : [];
  const members: any[] = Array.isArray(membersData) ? membersData : [];
  const todaySales: any[] = Array.isArray(todaySalesData) ? todaySalesData : [];

  const [cart, setCart] = useState<CartItem[]>([]);
  const [message, setMessage] = useState('');
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showSalesHistory, setShowSalesHistory] = useState(false);
  const [editProduct, setEditProduct] = useState<any>(null);
  const [productForm, setProductForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [productToDelete, setProductToDelete] = useState<any>(null);
  const [saleToDelete, setSaleToDelete] = useState<any>(null);

  const loadProducts = () => mutateProducts();

  const addToCart = (product: any) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product._id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((i) => (i.productId === product._id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { productId: product._id, name: product.name, price: product.price, quantity: 1 }];
    });
  };

  const updateQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
    } else {
      setCart((prev) => prev.map((i) => (i.productId === productId ? { ...i, quantity: qty } : i)));
    }
  };

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const total = Math.max(0, subtotal - discount);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    try {
      await api.post('/sales', {
        items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        memberId: selectedMemberId || undefined,
        notes: `${selectedMemberId ? 'عضو مسجل' : 'عميل نقدي'} - ${paymentMethod === 'cash' ? 'نقدي' : paymentMethod === 'card' ? 'بطاقة' : 'محفظة'}`,
        paymentMethod,
        discount,
      });
      setMessage('✅ تمت عملية البيع بنجاح');
      setCart([]);
      setDiscount(0);
      setSelectedMemberId('');
      loadProducts();
      mutateSales();
      setTimeout(() => setMessage(''), 3000);
    } catch (err: any) {
      setMessage('❌ ' + (err.response?.data?.message || 'حصل خطأ'));
    }
  };

  const openAddForm = () => {
    setEditProduct(null);
    setProductForm(emptyForm);
    setImageFile(null);
    setImagePreview('');
    setShowAddProduct(true);
  };

  const openEditForm = (product: any) => {
    setEditProduct(product);
    setProductForm({
      name: product.name,
      category: product.category,
      price: product.price,
      costPrice: product.costPrice || '',
      stock: product.stock,
      imageUrl: product.image?.startsWith('http') ? product.image : '',
    });
    setImageFile(null);
    setImagePreview(product.image ? (product.image.startsWith('http') ? product.image : `${API_BASE}${product.image}`) : '');
    setShowAddProduct(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setProductForm((prev) => ({ ...prev, imageUrl: '' }));
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(productForm).forEach(([k, v]) => {
        if (k !== 'imageUrl') fd.append(k, String(v));
      });
      if (imageFile) {
        fd.append('image', imageFile);
      } else if (productForm.imageUrl.trim()) {
        fd.append('imageUrl', productForm.imageUrl.trim());
      }
      if (editProduct) {
        await api.put(`/products/${editProduct._id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      } else {
        await api.post('/products', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
      setShowAddProduct(false);
      setEditProduct(null);
      setProductForm(emptyForm);
      setImageFile(null);
      setImagePreview('');
      loadProducts();
    } catch (err: any) {
      setMessage('❌ ' + (err.response?.data?.message || 'فشل حفظ المنتج'));
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!productToDelete) return;
    try {
      await api.delete(`/products/${productToDelete._id}`);
      setProductToDelete(null);
      loadProducts();
    } catch (err: any) {
      setProductToDelete(null);
      setMessage('❌ ' + (err.response?.data?.message || 'فشل حذف المنتج'));
    }
  };

  const handleConfirmDeleteSale = async () => {
    if (!saleToDelete) return;
    try {
      await api.delete(`/sales/${saleToDelete._id}`);
      setSaleToDelete(null);
      mutateSales();
      loadProducts();
    } catch (err: any) {
      setSaleToDelete(null);
      setMessage('❌ ' + (err.response?.data?.message || 'فشل حذف عملية البيع'));
    }
  };

  const allCategories = ['كل المنتجات', ...Array.from(new Set(products.map((p) => p.category).filter(Boolean)))];
  if (allCategories.length === 1) {
    allCategories.push('مكملات غذائية', 'مشروبات', 'إكسسوارات');
  }

  const orderCode = `#POS-${1000 + todaySales.length + 1}`;
  const todaySalesTotal = todaySales.reduce((s, sale) => s + (sale.total || 0), 0);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-main)', direction: dir }}>
      <TopHeader title={pick('المتجر والكاشير', 'POS & Store')} />
      <main style={{ padding: '24px 36px 40px' }}>
      {/* Action Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-heading)', margin: 0 }}>
            {pick('نقطة البيع والمخزون', 'Point of Sale & Inventory')}
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
            {pick('إدارة منتجات الجيم والفواتير اليومية وحركة المخزن.', 'Manage club products, daily checkout, and stock levels.')}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={openAddForm}
            style={{
              background: 'var(--btn-primary-bg)',
              border: '1px solid var(--btn-primary-border)',
              color: 'var(--btn-primary-text)',
              padding: '9px 18px',
              borderRadius: 10,
              fontWeight: 700,
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Plus size={15} strokeWidth={2.2} />
            {pick('منتج جديد', 'New Product')}
          </button>
          <button
            onClick={() => setShowSalesHistory(true)}
            style={{
              background: 'var(--bg-card-hover)',
              border: '1px solid var(--border-color)',
              color: '#e2e8f0',
              padding: '9px 18px',
              borderRadius: 10,
              fontWeight: 700,
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Receipt size={15} />
            {pick('سجل المبيعات', 'Sales Log')} ({todaySales.length})
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) 340px',
        gap: 20,
        alignItems: 'start',
      }}>
        {/* Products Area */}
        <div>
          {/* Search Bar */}
          <div style={{ position: 'relative', marginBottom: 14 }}>
            <Search size={16} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              placeholder={pick('بحث باسم المنتج أو مسح الباركود', 'Search product or scan barcode')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                padding: '12px 18px 12px 42px',
                borderRadius: 12,
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-heading)',
                fontSize: 13,
              }}
            />
          </div>

          {/* Category Tabs */}
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', marginBottom: 18, padding: '0 4px' }}>
            {allCategories.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  style={{
                    background: 'transparent',
                    color: isActive ? '#fff' : 'var(--text-muted)',
                    fontWeight: isActive ? 700 : 500,
                    fontSize: 12,
                    padding: '6px 2px',
                    borderBottom: isActive ? '2px solid var(--accent-purple)' : '2px solid transparent',
                    borderRadius: 0,
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Products Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
            gap: 16,
          }}>
            {products.map((p) => {
              const isOutOfStock = p.stock <= 0;
              return (
                <div
                  key={p._id}
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 16,
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    position: 'relative',
                    opacity: isOutOfStock ? 0.6 : 1,
                  }}
                >
                  <div style={{ position: 'absolute', top: 22, left: 22, zIndex: 3, display: 'flex', gap: 6 }}>
                    <button
                      onClick={() => openEditForm(p)}
                      title="تعديل"
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        background: 'rgba(12, 13, 20, 0.75)',
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => setProductToDelete(p)}
                      title="حذف"
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        background: 'rgba(12, 13, 20, 0.75)',
                        color: '#f87171',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid rgba(239,68,68,0.2)',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div style={{
                    height: 145,
                    borderRadius: 12,
                    background: '#1c1e2e',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    {p.image ? (
                      <img
                        src={p.image.startsWith('http') ? p.image : `${API_BASE}${p.image}`}
                        alt={p.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 10 }}
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    ) : (
                      <ShoppingBag size={40} style={{ color: '#475569' }} />
                    )}
                  </div>

                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-heading)', marginBottom: 4 }}>{p.name}</div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: isOutOfStock ? '#ef4444' : '#22c55e' }}>
                      {isOutOfStock ? 'نفد من المخزن' : `متوفر ${p.stock} قطعة`}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 4 }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#fff' }}>
                      {p.price} <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>ج.م</span>
                    </div>
                    <button
                      onClick={() => addToCart(p)}
                      disabled={isOutOfStock}
                      style={{
                        background: 'var(--secondary)',
                        color: 'var(--text-main)',
                        padding: '8px 18px',
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 700,
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      + إضافة
                    </button>
                  </div>
                </div>
              );
            })}

            {products.length === 0 && (
              <div style={{
                gridColumn: '1 / -1',
                textAlign: 'center',
                padding: '60px 20px',
                background: 'var(--bg-card)',
                borderRadius: 16,
                border: '1px dashed var(--border-color)',
                color: 'var(--text-muted)',
              }}>
                <ShoppingBag size={42} style={{ margin: '0 auto 10px', opacity: 0.4 }} />
                <div>لا توجد منتجات مطابقة حالياً</div>
              </div>
            )}
          </div>
        </div>

        {/* Left Panel: Current Order */}
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 16,
          padding: 20,
          position: 'sticky',
          top: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-heading)' }}>{pick('الطلب الحالي', 'Current Order')}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              {pick('كاشير:', 'Cashier:')} {cashier?.name || pick('النظام', 'System')} · {orderCode}
            </div>
          </div>

          <select
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: 10,
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-heading)',
              fontSize: 12,
            }}
          >
            <option value="">{pick('عميل نقدي', 'Walk-in Customer')}</option>
            {members.map((m) => (
              <option key={m._id} value={m._id}>{m.name}</option>
            ))}
          </select>

          {message && (
            <div style={{
              padding: '10px 12px',
              borderRadius: 10,
              fontSize: 12,
              fontWeight: 700,
              textAlign: 'center',
              background: message.includes('✅') ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
              color: message.includes('✅') ? '#4ade80' : '#f87171',
            }}>
              {message}
            </div>
          )}

          {/* Cart Items */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minHeight: 90, maxHeight: 260, overflowY: 'auto' }}>
            {cart.map((item) => (
              <div key={item.productId} style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                paddingBottom: 12,
                borderBottom: '1px solid var(--border-color)',
              }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>{item.name}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    background: 'var(--secondary)',
                    borderRadius: 8,
                    padding: '4px 10px',
                  }}>
                    <button onClick={() => updateQty(item.productId, item.quantity + 1)} style={{ background: 'transparent', color: '#fff', fontSize: 15 }}>+</button>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#fff', minWidth: 16, textAlign: 'center' }}>{item.quantity}</span>
                    <button onClick={() => updateQty(item.productId, item.quantity - 1)} style={{ background: 'transparent', color: '#fff', fontSize: 15 }}>-</button>
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-muted)' }}>
                    {(item.price * item.quantity).toLocaleString()} ج.م
                  </span>
                </div>
              </div>
            ))}

            {cart.length === 0 && (
              <div style={{ textAlign: 'center', padding: '24px 10px', color: 'var(--text-muted)', fontSize: 12 }}>
                <ShoppingCart size={32} style={{ margin: '0 auto 8px', opacity: 0.35 }} />
                <div>{pick('اضغط "+ إضافة" على أي منتج', 'Click "+ Add" on any item')}</div>
              </div>
            )}
          </div>

          {/* Totals */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid var(--border-color)', paddingTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)' }}>
              <span>{pick('المجموع الفرعي', 'Subtotal')}</span>
              <span style={{ color: 'var(--text-heading)', fontWeight: 700 }}>{subtotal.toLocaleString()} {currency}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
              <span>{pick('الخصم', 'Discount')}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <input
                  type="number"
                  min="0"
                  max={subtotal}
                  value={discount || ''}
                  onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="0"
                  style={{
                    width: 60,
                    padding: '3px 6px',
                    borderRadius: 6,
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-heading)',
                    fontSize: 12,
                    textAlign: 'center',
                  }}
                />
                <span>{currency}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: 12 }}>
            <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-heading)' }}>{pick('الإجمالي', 'Total')}</span>
            <span className="tabular-nums" style={{ fontSize: 22, fontWeight: 900, color: 'var(--text-heading)' }}>{total.toLocaleString()} {currency}</span>
          </div>

          {/* Payment Method */}
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>{pick('طريقة الدفع', 'Payment Method')}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {[
                { key: 'cash', label: pick('نقدي', 'Cash') },
                { key: 'card', label: pick('بطاقة', 'Card') },
                { key: 'wallet', label: pick('محفظة', 'Wallet') },
              ].map((pm) => {
                const isActive = paymentMethod === pm.key;
                return (
                  <button
                    key={pm.key}
                    onClick={() => setPaymentMethod(pm.key as PaymentMethod)}
                    style={{
                      padding: '9px 6px',
                      borderRadius: 8,
                      background: isActive ? 'var(--btn-primary-bg)' : 'var(--secondary)',
                      color: isActive ? 'var(--btn-primary-text)' : 'var(--text-main)',
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {pm.label} {isActive ? '✓' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Checkout Button */}
          <div>
            <button
              onClick={handleCheckout}
              disabled={cart.length === 0}
              style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: 10,
                background: cart.length > 0 ? 'var(--btn-primary-bg)' : 'var(--secondary)',
                color: cart.length > 0 ? 'var(--btn-primary-text)' : 'var(--text-muted)',
                fontSize: 13,
                fontWeight: 800,
              }}
            >
              {pick('تأكيد الدفع', 'Complete Sale')} · {total.toLocaleString()} {currency}
            </button>
            <div style={{ textAlign: 'center', fontSize: 10, color: 'var(--text-muted)', marginTop: 8 }}>
              {pick('سيتم تحديث المخزون وتسجيل الفاتورة مباشرة', 'Inventory & receipt update automatically')}
            </div>
          </div>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {showAddProduct && (
        <div className="modal-overlay" onClick={() => setShowAddProduct(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h3>{editProduct ? 'تعديل المنتج' : 'إضافة منتج جديد'}</h3>
              <button className="modal-close" onClick={() => setShowAddProduct(false)}>✕</button>
            </div>
            <form onSubmit={handleSaveProduct} style={{ padding: '0 20px 20px' }}>
              <div style={{ textAlign: 'center', marginBottom: 16 }}>
                <label htmlFor="product-img" style={{ cursor: 'pointer' }}>
                  <div style={{
                    width: 110,
                    height: 110,
                    borderRadius: 14,
                    border: '2px dashed var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 6px',
                    overflow: 'hidden',
                    background: 'rgba(255, 255, 255, 0.04)',
                  }}>
                    {imagePreview
                      ? <img src={imagePreview} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : <ShoppingBag size={30} style={{ color: 'var(--text-muted)' }} />
                    }
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>اضغط لاختيار صورة (اختياري)</span>
                </label>
                <input id="product-img" type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageChange} />
              </div>
              <div className="form-row">
                <div>
                  <label>اسم المنتج</label>
                  <input value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} required />
                </div>
                <div>
                  <label>الفئة</label>
                  <select value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}>
                    {BASE_CATEGORIES.filter(c => c !== 'كل المنتجات').map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label>سعر البيع (ج.م)</label>
                  <input type="number" min="0" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} required />
                </div>
                <div>
                  <label>الكمية بالمخزن</label>
                  <input type="number" min="0" value={productForm.stock} onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })} required />
                </div>
                <div style={{ flex: '1 1 100%' }}>
                  <label>أو رابط الصورة (URL)</label>
                  <input
                    type="url"
                    placeholder="https://example.com/product.jpg"
                    value={productForm.imageUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProductForm({ ...productForm, imageUrl: val });
                      if (val.trim()) {
                        setImageFile(null);
                        setImagePreview(val.trim());
                      } else if (!imageFile) {
                        setImagePreview('');
                      }
                    }}
                    style={{ direction: 'ltr', textAlign: 'left' }}
                  />
                </div>
              </div>
              <button type="submit" className="btn-primary" style={{ width: '100%', marginTop: 12, padding: 12, borderRadius: 10, fontWeight: 700 }}>
                {editProduct ? 'حفظ التعديلات' : 'إضافة المنتج'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Today's Sales History Modal */}
      {showSalesHistory && (
        <div className="modal-overlay" onClick={() => setShowSalesHistory(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div className="modal-header">
              <h3>سجل مبيعات اليوم ({todaySales.length} فاتورة · {todaySalesTotal.toLocaleString()} ج.م)</h3>
              <button className="modal-close" onClick={() => setShowSalesHistory(false)}>✕</button>
            </div>
            <div style={{ padding: '0 20px 20px', maxHeight: '65vh', overflowY: 'auto' }}>
              {todaySales.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)', fontSize: 13 }}>
                  لا توجد مبيعات مسجلة اليوم حتى الآن
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {todaySales.map((s) => (
                    <div key={s._id} style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 12,
                      padding: '12px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                    }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-heading)' }}>
                          {s.items?.map((i: any) => `${i.name} ×${i.quantity}`).join('، ')}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                          {s.member?.name || 'عميل نقدي'} · {s.cashier?.name || 'كاشير'} · {new Date(s.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: 14, fontWeight: 800, color: '#22c55e' }}>{s.total} ج.م</span>
                        <button
                          onClick={() => setSaleToDelete(s)}
                          title="إلغاء واسترجاع للمخزون"
                          style={{ padding: 6, borderRadius: 8, background: 'rgba(239,68,68,0.12)', color: '#f87171' }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Product */}
      <ConfirmModal
        open={!!productToDelete}
        type="danger"
        title="تأكيد حذف المنتج"
        message={<span>هل أنت متأكد من حذف المنتج <strong style={{ color: 'var(--text-heading)' }}>"{productToDelete?.name}"</strong>؟</span>}
        confirmText="نعم، احذف"
        cancelText="إلغاء"
        onConfirm={handleConfirmDeleteProduct}
        onCancel={() => setProductToDelete(null)}
      />

      {/* Confirm Delete Sale */}
      <ConfirmModal
        open={!!saleToDelete}
        type="danger"
        title="تأكيد إلغاء الفاتورة"
        message="سيتم استرجاع الكميات للمخزون وخصم المبلغ من إيراد اليوم، هل أنت متأكد؟"
        confirmText="نعم، ألغِ الفاتورة"
        cancelText="إلغاء"
        onConfirm={handleConfirmDeleteSale}
        onCancel={() => setSaleToDelete(null)}
      />
      </main>
    </div>
  );
};

export default Cashier;
