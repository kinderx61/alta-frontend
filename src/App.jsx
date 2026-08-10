import React, { useState, useEffect } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';

const API_URL = 'https://alta-backend.onrender.com';

export default function App() {
  const [swiper, setSwiper] = useState(null);
  const [activeTab, setActiveTab] = useState(0);
  const [products, setProducts] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [cart, setCart] = useState([]);
  const [user, setUser] = useState({ bonuses: 0, isFirstOrder: true, firstName: '', username: '' });

  // Форма доставки с чистыми значениями
  const [delivery, setDelivery] = useState({
    fullName: '',
    city: '',
    postalCode: '',
    address: '',
    phone: '',
    service: 'ПОЧТА РОССИИ'
  });

  const [useBonuses, setUseBonuses] = useState(0);

  useEffect(() => {
    // 1. Подгрузка товаров с бэкенда
    fetch(`${API_URL}/api/products`)
      .then(res => res.json())
      .then(data => setProducts(data))
      .catch(err => console.error('Ошибка загрузки товаров:', err));

    // 2. Инициализация Telegram WebApp и авторизация пользователя
    if (window.Telegram?.WebApp) {
      const tg = window.Telegram.WebApp;
      tg.ready();
      tg.expand();

      const tgUser = tg.initDataUnsafe?.user;
      if (tgUser) {
        // Запрашиваем или создаем юзера в БД через бэкенд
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
            // Автозаполнение имени в доставке из аккаунта TG
            setDelivery(prev => ({ ...prev, fullName: dbUser.first_name || '' }));
          })
          .catch(err => console.error('Ошибка инициализации юзера:', err));
      }
    }
  }, []);

  const toggleFavorite = (id) => {
    setFavorites(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const addToCart = (product) => {
    setCart(prev => [...prev, product]);
  };

  const removeFromCart = (index) => {
    setCart(prev => prev.filter((_, i) => i !== index));
  };

  const cartTotal = cart.reduce((sum, item) => sum + Number(item.price), 0);
  const finalTotal = Math.max(0, cartTotal - useBonuses);

  const handleOrder = async () => {
    if (cart.length === 0) return alert('Корзина пуста');
    if (!delivery.fullName || !delivery.city || !delivery.phone) {
      return alert('Пожалуйста, заполните основные поля доставки');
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
          bonusesUsed: useBonuses
        })
      });

      const data = await res.json();
      if (data.success) {
        alert(`Заказ №${data.orderId} успешно создан! Отправьте чек в бот для подтверждения.`);
        setCart([]);
        setUseBonuses(0);
      }
    } catch (err) {
      alert('Ошибка при создании заказа');
    }
  };

  return (
    <div className="max-w-md mx-auto min-h-screen bg-white flex flex-col justify-between font-sans relative pb-16">
      
      {/* Главная область свайпов */}
      <Swiper
        onSwiper={setSwiper}
        onSlideChange={(s) => setActiveTab(s.activeIndex)}
        className="w-full flex-1"
      >
        {/* ЭКРАН 1: МАГАЗИН */}
        <SwiperSlide className="p-4">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-2xl font-black tracking-tighter">ALTA®</h1>
              <p className="text-xs text-gray-400 font-semibold tracking-widest">CONCEPT STORE</p>
            </div>
            <button className="bg-black text-white px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider">
              Категории
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {products.map((p) => (
              <div key={p.id} className="relative group">
                <div className="bg-gray-100 rounded-3xl h-48 mb-2 relative overflow-hidden flex items-center justify-center">
                  <button 
                    onClick={() => toggleFavorite(p.id)}
                    className="absolute top-3 right-3 bg-white p-2 rounded-full shadow-sm"
                  >
                    {favorites.includes(p.id) ? '❤️' : '🤍'}
                  </button>
                  <button 
                    onClick={() => addToCart(p)}
                    className="absolute bottom-3 right-3 bg-black text-white w-8 h-8 rounded-full flex items-center justify-center text-lg font-bold"
                  >
                    +
                  </button>
                </div>
                <h3 className="font-extrabold text-xs tracking-wide uppercase">{p.name}</h3>
                <p className="text-xs text-gray-500 font-semibold mt-0.5">{p.price} ₽</p>
              </div>
            ))}
          </div>

          {/* Плавающая кнопка избранного */}
          <div className="fixed bottom-20 right-4 bg-black text-white rounded-full p-4 shadow-xl flex items-center justify-center z-50">
            ❤️ <span className="ml-1 text-xs font-bold">{favorites.length}</span>
          </div>
        </SwiperSlide>

        {/* ЭКРАН 2: КОРЗИНА */}
        <SwiperSlide className="p-4">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-black italic tracking-wider uppercase">Корзина</h1>
            <button onClick={() => setCart([])} className="text-xs font-bold text-red-500 bg-red-50 px-3 py-1.5 rounded-full">
              Очистить
            </button>
          </div>

          {/* Список выбранных товаров */}
          <div className="space-y-3 mb-6">
            {cart.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-4">Корзина пуста</p>
            ) : (
              cart.map((item, idx) => (
                <div key={idx} className="bg-gray-50 p-4 rounded-2xl flex justify-between items-center">
                  <div>
                    <p className="font-bold text-xs uppercase">{item.name}</p>
                    <p className="text-xs text-gray-400">{item.price} ₽</p>
                  </div>
                  <button onClick={() => removeFromCart(idx)} className="text-gray-400 font-bold">✕</button>
                </div>
              ))
            )}
          </div>

          {/* Поля ввода с подсказками (Placeholders) */}
          <div className="space-y-3 mb-6">
            <p className="text-[10px] font-bold tracking-widest text-gray-400 uppercase">Данные доставки</p>
            <input 
              placeholder="ФИО получателя" 
              className="w-full bg-gray-50 p-3.5 rounded-2xl text-xs font-semibold outline-none" 
              value={delivery.fullName} 
              onChange={e => setDelivery({...delivery, fullName: e.target.value})} 
            />
            <div className="flex gap-2">
              <input 
                placeholder="Город" 
                className="w-2/3 bg-gray-50 p-3.5 rounded-2xl text-xs font-semibold outline-none" 
                value={delivery.city} 
                onChange={e => setDelivery({...delivery, city: e.target.value})} 
              />
              <input 
                placeholder="Индекс" 
                className="w-1/3 bg-gray-50 p-3.5 rounded-2xl text-xs font-semibold outline-none" 
                value={delivery.postalCode} 
                onChange={e => setDelivery({...delivery, postalCode: e.target.value})} 
              />
            </div>
            <input 
              placeholder="Улица, дом, квартира" 
              className="w-full bg-gray-50 p-3.5 rounded-2xl text-xs font-semibold outline-none" 
              value={delivery.address} 
              onChange={e => setDelivery({...delivery, address: e.target.value})} 
            />
            <input 
              placeholder="Номер телефона" 
              className="w-full bg-gray-50 p-3.5 rounded-2xl text-xs font-semibold outline-none" 
              value={delivery.phone} 
              onChange={e => setDelivery({...delivery, phone: e.target.value})} 
            />
          </div>

          {/* Кастомный слайдер списания бонусов */}
          <div className="bg-gray-50 p-4 rounded-3xl mb-6">
            <div className="flex justify-between items-center mb-2">
              <div>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Бонусы ALTA</p>
                <p className="text-xs font-bold">Доступно: {user.bonuses} Б</p>
              </div>
              <span className="bg-black text-white font-bold text-xs px-3 py-1 rounded-full">{useBonuses} Б</span>
            </div>
            <input 
              type="range" 
              min="0" 
              max={Math.min(user.bonuses, cartTotal)} 
              value={useBonuses} 
              onChange={(e) => setUseBonuses(Number(e.target.value))} 
              className="w-full accent-black"
            />
          </div>

          {/* Чек и кнопка заказа */}
          <div className="bg-black text-white p-6 rounded-3xl space-y-4">
            <div className="flex justify-between text-xs text-gray-400 font-bold uppercase">
              <span>Сумма покупок</span>
              <span>{cartTotal} ₽</span>
            </div>
            <div className="flex justify-between text-xs text-green-400 font-bold uppercase">
              <span>Ваша выгода</span>
              <span>-{useBonuses} ₽</span>
            </div>
            <div className="border-t border-gray-800 pt-3 flex justify-between items-center">
              <span className="font-black italic text-xl">ИТОГО</span>
              <span className="font-black text-2xl">{finalTotal} ₽</span>
            </div>
            <button onClick={handleOrder} className="w-full bg-white text-black py-4 rounded-2xl font-black text-xs uppercase tracking-wider">
              Оформить заказ
            </button>
          </div>
        </SwiperSlide>

        {/* ЭКРАН 3: ПРОФИЛЬ */}
        <SwiperSlide className="p-4">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-full bg-gray-200 overflow-hidden flex items-center justify-center font-bold text-xl text-gray-500 uppercase">
              {user.firstName ? user.firstName[0] : 'U'}
            </div>
            <div>
              <h2 className="font-black text-lg italic uppercase">{user.firstName || 'ПОЛЬЗОВАТЕЛЬ'}</h2>
              <span className="bg-yellow-400 text-black text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase">
                Бонусы: {user.bonuses}
              </span>
            </div>
          </div>

          <div className="bg-gray-50 p-4 rounded-3xl mb-6">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Ваш уровень привилегий</p>
            <p className="font-black text-sm italic uppercase mt-1">Накопительная бонусная система (15% 1-й заказ / 5% последующие)</p>
          </div>

          <a 
            href="https://t.me/AltaClotheswrk" 
            target="_blank" 
            rel="noreferrer"
            className="block text-center w-full bg-blue-50 text-blue-600 font-bold text-xs py-4 rounded-2xl uppercase tracking-wider mb-6"
          >
            Нужна помощь? Напишите нам
          </a>
        </SwiperSlide>
      </Swiper>

      {/* Нижняя навигация */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 flex justify-around py-3 text-[10px] font-black uppercase tracking-widest max-w-md mx-auto z-50">
        <button onClick={() => swiper?.slideTo(0)} className={activeTab === 0 ? 'text-black' : 'text-gray-300'}>Магазин</button>
        <button onClick={() => swiper?.slideTo(1)} className={activeTab === 1 ? 'text-black' : 'text-gray-300'}>Корзина</button>
        <button onClick={() => swiper?.slideTo(2)} className={activeTab === 2 ? 'text-black' : 'text-gray-300'}>Профиль</button>
      </div>

    </div>
  );
}
