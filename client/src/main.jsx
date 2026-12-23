import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { api } from './api'
import Products from './Products'
import Orders from './Orders'

function App() {
  const [user, setUser] = useState(null)
  const [page, setPage] = useState('login')

  useEffect(() => {
    document.title = { login: 'Вход', products: 'Товары', orders: 'Заказы' }[page]
  }, [page])

  async function login(event) {
    event.preventDefault()
    const data = await api(null, 'login', 'POST', Object.fromEntries(new FormData(event.target)))
    if (!data) return
    setUser(data)
    setPage('products')
  }

  function logout() {
    setUser(null)
    setPage('login')
  }

  const staff = ['Администратор', 'Менеджер'].includes(user?.role)

  return (
    <>
      <img src="/logo.png" alt="Пиксель" height="50" />
      {page === 'login' ? (
        <form onSubmit={login}>
          <h1>Вход</h1>
          <label>Логин <input name="login" required /></label>
          <label>Пароль <input name="password" type="password" required /></label>
          <button>Войти</button> <button type="button" onClick={() => setPage('products')}>Войти как гость</button>
        </form>
      ) : (
        <>
          <p align="right">{user?.name || 'Гость'} <button onClick={logout}>Выйти</button></p>
          {staff && <><button onClick={() => setPage('products')}>Товары</button> <button onClick={() => setPage('orders')}>Заказы</button></>}
          {page === 'products' ? <Products user={user} /> : <Orders user={user} />}
        </>
      )}
    </>
  )
}

createRoot(document.getElementById('root')).render(<App />)
