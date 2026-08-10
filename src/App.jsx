import React, { useState, useEffect, useRef } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';

const API_URL = 'https://alta-backend.onrender.com';

const CATEGORIES = ['Все', 'Худи', 'Футболки', 'Штаны', 'Аксессуары'];

export default function App() {
  const [swiper, setSwiper] = useState(null);
  const [activeTab, setActiveTab] = useState(0);
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('Все');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedSize, setSelectedSize] = useState('M');
  const [favorites, setFavorites] = useState([]);
  const [showFavoritesModal, setShowFavoritesModal] = useState(false);
  const [cart, setCart] = useState([]);
  const [animatingItemId, setAnimatingItemId] = useState(null);
  const [user, setUser] = useState({ bonuses: 0, isFirstOrder: true, firstName: '', username: '' });

  const [delivery, setDelivery] = useState({
    fullName: '',
    city: '',
    postalCode: '',
    address: '',
    phone: '',
    service: 'СДЭК'
  });

  const [useBonuses, setUseBonuses] = useState(0);

  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const touchEndX = useRef(0);
  const touchEndY = useRef(0);

  const triggerHaptic = (type = 'light') => {
    if (window.Telegram?.WebApp?.HapticFeedback) {
      if (type === 'success') {
        window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
      } else if (type === 'medium') {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('medium');
      } else if (type === 'heavy') {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('heavy');
      } else {
        window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
      }
    }
  };

  useEffect(() => {
    if (window.Telegram?.WebApp) {
      const tg = window.Telegram.WebApp;
      tg.ready();
      tg.expand();

      tg.BackButton.onClick(() => {
        if (showFavoritesModal) {
          setShowFavoritesModal(false);
        } else if (selectedProduct) {
          setSelectedProduct(null);
        }
      });

      const tgUser = tg.initDataUnsafe?.user;
      if (tgUser) {
        setUser(prev => ({
          ...prev,
          username: tgUser.username ? `@${tgUser.username}` : `id_${tgUser.id}`,
          firstName: tgUser.first_name || ''
        }));

        fetch(`${API_URL}/api/user/init`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            telegramId: tgUser.id,
            username: tgUser.username || '',
            firstName: tgUser.first_name || ''
          })
        })
          .then(res => res.json())
          .then(dbUser => {
            setUser(prev => ({
              ...prev,
              bonuses: dbUser.bonuses || 0,
              isFirstOrder: dbUser.is_first_order
            }));
          })
          .catch(err => console.error('Ошибка юзера:', err));
      }
    }

    fetch(`${API_URL}/api/products`)
      .then(res => res.json())
      .then(data => setProducts(data))
      .catch(err => console.error('Ошибка загрузки товаров:', err));
  }, []);

  useEffect(() => {
    if (window.Telegram?.WebApp?.BackButton) {
      if (selectedProduct || showFavoritesModal) {
        window.Telegram.WebApp.BackButton.show();
      } else {
        window.Telegram.WebApp.BackButton.hide();
      }
    }
  }, [selectedProduct, showFavoritesModal]);

  const handleTouchStart = (e) => {
    touchStartX.current = e.targetTouches[0].clientX;
    touchStartY.current = e.targetTouches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    touchEndX.current = e.changedTouches[0].clientX;
    touchEndY.current = e.changedTouches[0].clientY;

    const diffX = touchStartX.current - touchEndX.current;
    const diffY = touchStartY.current - touchEndY.current;

    if (Math.abs(diffX) > Math.abs(diffY)) {
      if (diffX > 70 && activeTab < 2) {
        swiper?.slideTo(activeTab + 1);
      } else if (diffX < -70 && activeTab > 0) {
        swiper?.slideTo(activeTab - 1);
      }
    }
  };

  const toggleFavorite = (id, e) => {
    if (e) e.stopPropagation();
    triggerHaptic('medium');
    setAnimatingItemId(`fav-${id}`);
    setTimeout(() => setAnimatingItemId(null), 300);

    setFavorites(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const addToCart = (product, size = 'M', e) => {
    if (e) e.stopPropagation();
    triggerHaptic('success');
    setAnimatingItemId(`cart-${product.id}`);
    setTimeout(() => setAnimatingItemId(null), 400);

    setCart(prev => [...prev, { ...product, selectedSize: size }]);
    if (selectedProduct) setSelectedProduct(null);
  };

  const removeFromCart = (index) => {
    triggerHaptic('heavy');
    setCart(prev => prev.filter((_, i) => i !== index));
  };

  const filteredProducts = selectedCategory === 'Все' 
    ? products 
    : products.filter(p => p.category?.toLowerCase() === selectedCategory.toLowerCase());

  const favoriteProducts = products.filter(p => favorites.includes(p.id));

  const cartTotal = cart.reduce((sum, item) => sum + Number(item.price), 0);
  const finalTotal = Math.max(0, cartTotal - useBonuses);

  const handleOrder = async () => {
    triggerHaptic('heavy');
    if (cart.length === 0) return alert('Корзина пуста');
    if (!delivery.fullName || !delivery.city || !delivery.phone) {
      return alert('Пожалуйста, заполните ФИО, город и телефон получателя!');
    }

    const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
    const userId = tgUser ? tgUser.id : 12345678;

    try {
      const res = await fetch(`${API_URL}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          telegramUsername: user.username,
          ...delivery,
          deliveryType: delivery.service,
          totalAmount: finalTotal,
          bonusesUsed: useBonuses,
          items: cart
        })
      });

      const data = await res.json();
      if (data.success) {
        alert(`Заказ №${data.orderId} успешно создан! Отправьте чек в бот для подтверждения.`);
        setCart([]);
        setUseBonuses(0);
        swiper?.slideTo(0);
      }
    } catch (err) {
      alert('Ошибка при создании заказа');
    }
  };

  // Получить массив обложки/картинок
  const getProductImage = (p, index = 0) => {
    if (p.image_urls && p.image_urls.length > index) return p.image_urls[index];
    if (p.image_url) return p.image_url;
    return 'https://via.placeholder.com/300';
  };

  return (
    <div 
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="max-w-md mx-auto min-h-screen bg-white flex flex-col justify-between font-sans relative pb-20 select-none touch-pan-y"
    >
      
      <Swiper
        onSwiper={setSwiper}
        allowTouchMove={false}
        onSlideChange={(s) => {
          triggerHaptic('light');
          setActiveTab(s.activeIndex);
        }}
        className="w-full flex-1"
      >
        {/* КАТАЛОГ */}
        <SwiperSlide className="p-4 h-full overflow-y-auto">
          <div className="mb-4">
            <h1 className="text-2xl font-black tracking-tighter">ALTA®</h1>
            <p className="text-[10px] text-gray-400 font-bold tracking-widest">CONCEPT STORE</p>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-3 mb-4 no-scrollbar">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                onClick={() => { triggerHaptic('light'); setSelectedCategory(cat); }}
                className={`px-4 py-2 rounded-2xl text-xs font-extrabold whitespace-nowrap transition-all duration-200 ${
                  selectedCategory === cat 
                    ? 'bg-black text-white shadow-md scale-105' 
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4 pb-12">
            {filteredProducts.map((p) => (
              <div 
                key={p.id} 
                className="relative group cursor-pointer"
                onClick={() => { triggerHaptic('light'); setSelectedProduct(p); }}
              >
                <div className="bg-gray-100 rounded-3xl h-48 mb-2 relative overflow-hidden flex items-center justify-center">
                  <img 
                    src={getProductImage(p, 0)} 
                    alt={p.name} 
                    className="w-full h-full object-cover" 
                  />
                  
                  <button 
                    onClick={(e) => toggleFavorite(p.id, e)}
                    className={`absolute top-3 right-3 bg-white/80 backdrop-blur-md p-2 rounded-full shadow-sm text-xs transition-transform active:scale-75 ${
                      animatingItemId === `fav-${p.id}` ? 'scale-125' : 'scale-100'
                    }`}
                  >
                    {favorites.includes(p.id) ? '❤️' : '🤍'}
                  </button>

                  <button 
                    onClick={(e) => addToCart(p, 'M', e)}
                    className={`absolute bottom-3 right-3 bg-black text-white w-9 h-9 rounded-full flex items-center justify-center text-lg font-bold shadow-md transition-transform active:scale-75 ${
                      animatingItemId === `cart-${p.id}` ? 'scale-125 bg-green-500' : 'scale-100'
                    }`}
                  >
                    +
                  </button>
                </div>
                <h3 className="font-extrabold text-xs tracking-wide uppercase truncate">{p.name}</h3>
                <p className="text-xs text-gray-500 font-semibold mt-0.5">{p.price} ₽</p>
              </div>
            ))}
          </div>
        </SwiperSlide>

        {/* КОРЗИНА */}
        <SwiperSlide className="p-4 h-full overflow-y-auto">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-black italic tracking-wider uppercase">Корзина</h1>
            {cart.length > 0 && (
              <button onClick={() => setCart([])} className="text-xs font-bold text-red-500 bg-red-50 px-3 py-1.5 rounded-full">
                Очистить
              </button>
            )}
          </div>

          <div className="space-y-3 mb-6">
            {cart.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-4xl mb-2">🛒</p>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Корзина пуста</p>
              </div>
            ) : (
              cart.map((item, idx) => (
                <div key={idx} className="bg-gray-50 p-4 rounded-2xl flex justify-between items-center">
                  <div>
                    <p className="font-extrabold text-xs uppercase">{item.name}</p>
                    <p className="text-[10px] text-gray-400 font-bold uppercase">Размер: {item.selectedSize}</p>
                    <p className="text-xs text-gray-900 font-bold mt-1">{item.price} ₽</p>
                  </div>
                  <button onClick={() => removeFromCart(idx)} className="text-gray-400 font-bold p-2">✕</button>
                </div>
              ))
            )}
          </div>

          {cart.length > 0 && (
            <>
              <div className="space-y-3 mb-6">
                <p className="text-[10px] font-bold tracking-widest text-gray-400 uppercase">Способ и данные доставки</p>
                
                <div className="grid grid-cols-3 gap-2">
                  {['СДЭК', 'ПОЧТА РОССИИ', 'ЯНДЕКС'].map(srv => (
                    <button 
                      key={srv}
                      onClick={() => { triggerHaptic('light'); setDelivery({...delivery, service: srv}); }}
                      className={`py-3 rounded-2xl text-[10px] font-bold uppercase transition-all ${
                        delivery.service === srv ? 'bg-black text-white' : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      {srv}
                    </button>
                  ))}
                </div>

                <div>
                  <p className="text-[9px] font-bold text-gray-400 uppercase mb-1 ml-1">Telegram аккаунт заказчика</p>
                  <input 
                    readOnly
                    disabled
                    value={user.username || '@telegram_user'} 
                    className="w-full bg-gray-200 text-gray-500 p-3.5 rounded-2xl text-xs font-bold cursor-not-allowed outline-none select-none" 
                  />
                </div>

                <input 
                  placeholder="ФИО получателя" 
                  className="w-full bg-gray-50 p-3.5 rounded-2xl text-xs font-semibold outline-none border border-transparent focus:border-black" 
                  value={delivery.fullName} 
                  onChange={e => setDelivery({...delivery, fullName: e.target.value})} 
                />
                <div className="flex gap-2">
                  <input 
                    placeholder="Город" 
                    className="w-2/3 bg-gray-50 p-3.5 rounded-2xl text-xs font-semibold outline-none border border-transparent focus:border-black" 
                    value={delivery.city} 
                    onChange={e => setDelivery({...delivery, city: e.target.value})} 
                  />
                  <input 
                    placeholder="Индекс" 
                    className="w-1/3 bg-gray-50 p-3.5 rounded-2xl text-xs font-semibold outline-none border border-transparent focus:border-black" 
                    value={delivery.postalCode} 
                    onChange={e => setDelivery({...delivery, postalCode: e.target.value})} 
                  />
                </div>
                <input 
                  placeholder="Адрес ПВЗ или улицу, дом" 
                  className="w-full bg-gray-50 p-3.5 rounded-2xl text-xs font-semibold outline-none border border-transparent focus:border-black" 
                  value={delivery.address} 
                  onChange={e => setDelivery({...delivery, address: e.target.value})} 
                />
                <input 
                  placeholder="Номер телефона" 
                  className="w-full bg-gray-50 p-3.5 rounded-2xl text-xs font-semibold outline-none border border-transparent focus:border-black" 
                  value={delivery.phone} 
                  onChange={e => setDelivery({...delivery, phone: e.target.value})} 
                />
              </div>

              <div className="bg-gray-50 p-4 rounded-3xl mb-6">
                <div className="flex justify-between items-center mb-2">
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Бонусы ALTA</p>
                    <p className="text-xs font-bold">Баланс: {user.bonuses} Б</p>
                  </div>
                  <span className="bg-black text-white font-bold text-xs px-3 py-1 rounded-full">{useBonuses} Б</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max={Math.min(user.bonuses, cartTotal)} 
                  value={useBonuses} 
                  onChange={(e) => { triggerHaptic('light'); setUseBonuses(Number(e.target.value)); }} 
                  className="w-full accent-black"
                />
              </div>

              <div className="bg-black text-white p-6 rounded-3xl space-y-4">
                <div className="flex justify-between text-xs text-gray-400 font-bold uppercase">
                  <span>Сумма</span>
                  <span>{cartTotal} ₽</span>
                </div>
                <div className="flex justify-between text-xs text-green-400 font-bold uppercase">
                  <span>Скидка бонусами</span>
                  <span>-{useBonuses} ₽</span>
                </div>
                <div className="border-t border-gray-800 pt-3 flex justify-between items-center">
                  <span className="font-black italic text-xl">ИТОГО</span>
                  <span className="font-black text-2xl">{finalTotal} ₽</span>
                </div>
                <button onClick={handleOrder} className="w-full bg-white text-black py-4 rounded-2xl font-black text-xs uppercase tracking-wider active:scale-95 transition-transform">
                  Оформить заказ
                </button>
              </div>
            </>
          )}
        </SwiperSlide>

        {/* ПРОФИЛЬ */}
        <SwiperSlide className="p-4 h-full overflow-y-auto">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-full bg-black text-white flex items-center justify-center font-black text-2xl uppercase">
              {user.firstName ? user.firstName[0] : 'U'}
            </div>
            <div>
              <h2 className="font-black text-lg italic uppercase">{user.firstName || 'ПОЛЬЗОВАТЕЛЬ'}</h2>
              <span className="bg-yellow-400 text-black text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase">
                {user.bonuses} Бонусов
              </span>
            </div>
          </div>

          <div className="bg-gray-50 p-5 rounded-3xl mb-4 space-y-2">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Программа лояльности</p>
            <p className="font-bold text-xs">🎁 15% кэшбэк на 1-й заказ</p>
            <p className="font-bold text-xs">⭐️ 5% кэшбэк на все последующие заказы</p>
          </div>

          <a 
            href="https://t.me/AltaClotheswrk" 
            target="_blank" 
            rel="noreferrer"
            className="block text-center w-full bg-gray-100 text-black font-extrabold text-xs py-4 rounded-2xl uppercase tracking-wider"
          >
            Поддержка ALTA
          </a>
        </SwiperSlide>
      </Swiper>

      {/* Кнопка "Избранное" */}
      {activeTab === 0 && (
        <button 
          onClick={() => { triggerHaptic('medium'); setShowFavoritesModal(true); }}
          className="fixed bottom-16 right-4 bg-black text-white rounded-full px-4 py-2.5 shadow-xl flex items-center justify-center gap-2 z-30 active:scale-90 transition-transform"
        >
          <span className="text-xs">❤️</span>
          <span className="text-xs font-black">{favorites.length}</span>
        </button>
      )}

      {/* Окно "Избранное" */}
      {showFavoritesModal && (
        <div className="fixed inset-0 bg-white z-50 p-4 overflow-y-auto">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-black uppercase">Избранное ({favoriteProducts.length})</h2>
            <button 
              onClick={() => setShowFavoritesModal(false)}
              className="bg-gray-100 text-black w-9 h-9 rounded-full font-bold"
            >
              ✕
            </button>
          </div>

          {favoriteProducts.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-4xl mb-2">🤍</p>
              <p className="text-xs font-bold uppercase">Список избранного пуст</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {favoriteProducts.map(p => (
                <div key={p.id} className="relative">
                  <div className="bg-gray-100 rounded-3xl h-44 mb-2 relative overflow-hidden">
                    <img src={getProductImage(p, 0)} alt={p.name} className="w-full h-full object-cover" />
                    <button 
                      onClick={(e) => toggleFavorite(p.id, e)}
                      className="absolute top-3 right-3 bg-white p-2 rounded-full text-xs shadow-sm"
                    >
                      ❤️
                    </button>
                  </div>
                  <h3 className="font-extrabold text-xs uppercase truncate">{p.name}</h3>
                  <p className="text-xs text-gray-500 font-semibold">{p.price} ₽</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Модальное окно просмотра товара с галереей фото */}
      {selectedProduct && (
        <div className="fixed inset-0 bg-white z-50 p-4 flex flex-col justify-between overflow-y-auto">
          <div>
            <div className="relative w-full h-80 bg-gray-100 rounded-3xl overflow-hidden mb-4">
              {/* Слайдер с фото товара */}
              <Swiper className="w-full h-full">
                {(selectedProduct.image_urls && selectedProduct.image_urls.length > 0 
                  ? selectedProduct.image_urls 
                  : [selectedProduct.image_url || 'https://via.placeholder.com/300']
                ).map((imgUrl, i) => (
                  <SwiperSlide key={i}>
                    <img src={imgUrl} alt={`${selectedProduct.name} ${i}`} className="w-full h-full object-cover" />
                  </SwiperSlide>
                ))}
              </Swiper>

              <button 
                onClick={() => setSelectedProduct(null)} 
                className="absolute top-4 right-4 z-10 bg-white/80 backdrop-blur-md text-black w-10 h-10 rounded-full font-bold flex items-center justify-center shadow-md"
              >
                ✕
              </button>
            </div>
            <h2 className="text-xl font-black uppercase mb-1">{selectedProduct.name}</h2>
            <p className="text-lg font-bold text-gray-500 mb-4">{selectedProduct.price} ₽</p>

            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Выберите размер</p>
            <div className="flex gap-2 mb-6">
              {['S', 'M', 'L', 'XL'].map(sz => (
                <button 
                  key={sz}
                  onClick={() => { triggerHaptic('light'); setSelectedSize(sz); }}
                  className={`flex-1 py-3 rounded-2xl font-extrabold text-xs transition-all ${
                    selectedSize === sz ? 'bg-black text-white shadow-sm' : 'bg-gray-100 text-black'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          <button 
            onClick={() => addToCart(selectedProduct, selectedSize)} 
            className="w-full bg-black text-white py-4 rounded-2xl font-black text-xs uppercase tracking-wider active:scale-95 transition-transform"
          >
            Добавить в корзину — {selectedProduct.price} ₽
          </button>
        </div>
      )}

      {/* Нижнее меню */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-md border-t border-gray-100 flex justify-around py-3 text-[10px] font-black uppercase tracking-widest max-w-md mx-auto z-40">
        <button 
          onClick={() => { triggerHaptic('light'); swiper?.slideTo(0); }} 
          className={`transition-colors ${activeTab === 0 ? 'text-black font-extrabold scale-105' : 'text-gray-300'}`}
        >
          Магазин
        </button>
        <button 
          onClick={() => { triggerHaptic('light'); swiper?.slideTo(1); }} 
          className={`transition-colors relative ${activeTab === 1 ? 'text-black font-extrabold scale-105' : 'text-gray-300'}`}
        >
          Корзина {cart.length > 0 && <span className="ml-1 bg-black text-white text-[9px] px-1.5 py-0.5 rounded-full">{cart.length}</span>}
        </button>
        <button 
          onClick={() => { triggerHaptic('light'); swiper?.slideTo(2); }} 
          className={`transition-colors ${activeTab === 2 ? 'text-black font-extrabold scale-105' : 'text-gray-300'}`}
        >
          Профиль
        </button>
      </div>

    </div>
  );
}
