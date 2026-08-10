import React, { useState, useEffect } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';

const API_URL = 'https://alta-backend.onrender.com';

export default function App() {
  const [swiper, setSwiper] = useState(null);
  const [activeTab, setActiveTab] = useState(0);
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedSize, setSelectedSize] = useState('M');
  const [favorites, setFavorites] = useState([]);
  const [cart, setCart] = useState([]);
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

  // Вспомогательная функция для виброотклика Telegram
  const triggerHaptic = (style = 'light') => {
    if (window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.impactOccurred(style);
    }
  };

  useEffect(() => {
    // 1. Инициализация Telegram WebApp
    if (window.Telegram?.WebApp) {
      const tg = window.Telegram.WebApp;
      tg.ready();
      tg.expand();

      // Управление системной кнопкой "Назад"
      tg.BackButton.onClick(() => {
        if (selectedProduct) {
          setSelectedProduct(null);
        } else if (activeTab !== 0) {
          swiper?.slideTo(0);
        }
      });

      const tgUser = tg.initDataUnsafe?.user;
      if (tgUser) {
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
            setUser({
              bonuses: dbUser.bonuses || 0,
              isFirstOrder: dbUser.is_first_order,
              firstName: dbUser.first_name,
              username: dbUser.username
            });
            setDelivery(prev => ({ ...prev, fullName: dbUser.first_name || '' }));
          })
          .catch(err => console.error('Ошибка юзера:', err));
      }
    }

    // 2. Загрузка товаров
    fetch(`${API_URL}/api/products`)
      .then(res => res.json())
      .then(data => setProducts(data))
      .catch(err => console.error('Ошибка товаров:', err));
  }, []);

  // Управление видимостью кнопки BackButton
  useEffect(() => {
    if (window.Telegram?.WebApp?.BackButton) {
      if (selectedProduct || activeTab !== 0) {
        window.Telegram.WebApp.BackButton.show();
      } else {
        window.Telegram.WebApp.BackButton.hide();
      }
    }
  }, [selectedProduct, activeTab]);

  const toggleFavorite = (id) => {
    triggerHaptic('medium');
    setFavorites(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const addToCart = (product, size) => {
    triggerHaptic('success');
    setCart(prev => [...prev, { ...product, selectedSize: size }]);
    setSelectedProduct(null);
  };

  const removeFromCart = (index) => {
    triggerHaptic('warning');
    setCart(prev => prev.filter((_, i) => i !== index));
  };

  const cartTotal = cart.reduce((sum, item) => sum + Number(item.price), 0);
  const finalTotal = Math.max(0, cartTotal - useBonuses);

  const handleOrder = async () => {
    triggerHaptic('heavy');
    if (cart.length === 0) return alert('Корзина пуста');
    if (!delivery.fullName || !delivery.city || !delivery.phone) {
      return alert('Пожалуйста, заполните ФИО, город и телефон!');
    }

    const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
    const userId = tgUser ? tgUser.id : 12345678;

    try {
      const res = await fetch(`${API_URL}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          ...delivery,
          deliveryType: delivery.service,
          totalAmount: finalTotal,
          bonusesUsed: useBonuses,
          items: cart
        })
      });

      const data = await res.json();
      if (data.success) {
        alert(`Заказ №${data.orderId} успешно создан! Отправьте чек в чат с ботом.`);
        setCart([]);
        setUseBonuses(0);
        swiper?.slideTo(0);
      }
    } catch (err) {
      alert('Ошибка при создании заказа');
    }
  };

  return (
    <div className="max-w-md mx-auto min-h-screen bg-white flex flex-col justify-between font-sans relative pb-16 select-none">
      
      {/* Главный слайдер */}
      <Swiper
        onSwiper={setSwiper}
        onSlideChange={(s) => {
          triggerHaptic('selection');
          setActiveTab(s.activeIndex);
        }}
        className="w-full flex-1"
      >
        {/* ЭКРАН 1: КАТАЛОГ */}
        <SwiperSlide className="p-4">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-2xl font-black tracking-tighter">ALTA®</h1>
              <p className="text-[10px] text-gray-400 font-bold tracking-widest">CONCEPT STORE</p>
            </div>
            <span className="bg-black text-white px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
              {products.length} Товаров
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {products.map((p) => (
              <div key={p.id} className="relative group" onClick={() => setSelectedProduct(p)}>
                <div className="bg-gray-100 rounded-3xl h-48 mb-2 relative overflow-hidden flex items-center justify-center">
                  <img 
                    src={p.image_url || 'https://via.placeholder.com/300'} 
                    alt={p.name} 
                    className="w-full h-full object-cover" 
                  />
                  <button 
                    onClick={(e) => { e.stopPropagation(); toggleFavorite(p.id); }}
                    className="absolute top-3 right-3 bg-white/80 backdrop-blur-md p-2 rounded-full shadow-sm text-xs"
                  >
                    {favorites.includes(p.id) ? '❤️' : '🤍'}
                  </button>
                </div>
                <h3 className="font-extrabold text-xs tracking-wide uppercase truncate">{p.name}</h3>
                <p className="text-xs text-gray-500 font-semibold mt-0.5">{p.price} ₽</p>
              </div>
            ))}
          </div>
        </SwiperSlide>

        {/* ЭКРАН 2: КОРЗИНА */}
        <SwiperSlide className="p-4">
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
              {/* Форма доставки */}
              <div className="space-y-3 mb-6">
                <p className="text-[10px] font-bold tracking-widest text-gray-400 uppercase">Способ и данные доставки</p>
                
                <div className="flex gap-2">
                  {['СДЭК', 'ПОЧТА РОССИИ', 'Яндекс Доставка'].map(srv => (
                    <button 
                      key={srv}
                      onClick={() => { triggerHaptic('selection'); setDelivery({...delivery, service: srv}); }}
                      className={`flex-1 py-3 rounded-2xl text-xs font-bold uppercase transition-all ${
                        delivery.service === srv ? 'bg-black text-white' : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      {srv}
                    </button>
                  ))}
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

              {/* Бонусы */}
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
                  onChange={(e) => { triggerHaptic('selection'); setUseBonuses(Number(e.target.value)); }} 
                  className="w-full accent-black"
                />
              </div>

              {/* Чек */}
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

        {/* ЭКРАН 3: ПРОФИЛЬ */}
        <SwiperSlide className="p-4">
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

      {/* Модальное окно просмотра товара */}
      {selectedProduct && (
        <div className="fixed inset-0 bg-white z-50 p-4 flex flex-col justify-between overflow-y-auto">
          <div>
            <div className="relative w-full h-80 bg-gray-100 rounded-3xl overflow-hidden mb-4">
              <img src={selectedProduct.image_url} alt={selectedProduct.name} className="w-full h-full object-cover" />
              <button 
                onClick={() => setSelectedProduct(null)} 
                className="absolute top-4 right-4 bg-white/80 backdrop-blur-md text-black w-10 h-10 rounded-full font-bold flex items-center justify-center"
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
                  onClick={() => { triggerHaptic('selection'); setSelectedSize(sz); }}
                  className={`flex-1 py-3 rounded-2xl font-extrabold text-xs ${
                    selectedSize === sz ? 'bg-black text-white' : 'bg-gray-100 text-black'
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
      <div className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-md border-t border-gray-100 flex justify-around py-3 text-[10px] font-black uppercase tracking-widest max-w-md mx-auto z-40">
        <button onClick={() => swiper?.slideTo(0)} className={activeTab === 0 ? 'text-black' : 'text-gray-300'}>Магазин</button>
        <button onClick={() => swiper?.slideTo(1)} className={activeTab === 1 ? 'text-black' : 'text-gray-300'}>
          Корзина {cart.length > 0 && `(${cart.length})`}
        </button>
        <button onClick={() => swiper?.slideTo(2)} className={activeTab === 2 ? 'text-black' : 'text-gray-300'}>Профиль</button>
      </div>

    </div>
  );
}
