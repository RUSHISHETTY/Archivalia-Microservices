import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ApiError, api, clearToken, getToken, type Book, type Borrow, type Fine, type UserProfile } from './api'
import './styles.css'

type AuthMode = 'login' | 'register'
type Section = 'catalog' | 'loans' | 'fines'
type Feedback = { kind: 'success' | 'error'; message: string }

const dateLabel = (value: string | null) => {
  if (!value) return 'Not returned'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date)
}

const moneyLabel = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)

const errorLabel = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.'

function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [section, setSection] = useState<Section>('catalog')
  const [authMode, setAuthMode] = useState<AuthMode>('login')
  const [credentials, setCredentials] = useState({ username: '', email: '', password: '', phone: '' })
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [sessionBusy, setSessionBusy] = useState(() => Boolean(getToken()))
  const [sessionNotice, setSessionNotice] = useState('')
  const [sessionUnavailable, setSessionUnavailable] = useState(false)
  const [books, setBooks] = useState<Book[]>([])
  const [borrows, setBorrows] = useState<Borrow[]>([])
  const [fines, setFines] = useState<Fine[]>([])
  const [search, setSearch] = useState('')
  const [dashboardBusy, setDashboardBusy] = useState(false)
  const [dashboardLoaded, setDashboardLoaded] = useState(false)
  const [dashboardError, setDashboardError] = useState('')
  const [actionBusy, setActionBusy] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const dashboardRequestId = useRef(0)

  const restoreSession = useCallback(async () => {
    if (!getToken()) return

    try {
      setProfile(await api.currentUser())
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        clearToken()
        setSessionNotice('Your session has expired. Sign in again to continue.')
      } else {
        setSessionUnavailable(true)
        setSessionNotice(`Could not reconnect to the library service: ${errorLabel(error)}`)
      }
    } finally {
      setSessionBusy(false)
    }
  }, [])

  useEffect(() => {
    void restoreSession()
  }, [restoreSession])

  const loadDashboard = useCallback(async () => {
    if (!profile) return
    const requestId = ++dashboardRequestId.current
    try {
      const [nextBooks, nextBorrows, nextFines] = await Promise.all([
        api.books(),
        api.borrowsForUser(profile.id),
        api.finesForUser(profile.id),
      ])
      if (requestId !== dashboardRequestId.current) return
      setBooks(nextBooks)
      setBorrows(nextBorrows)
      setFines(nextFines)
      setDashboardError('')
    } catch (error) {
      if (requestId === dashboardRequestId.current) setDashboardError(errorLabel(error))
    } finally {
      if (requestId === dashboardRequestId.current) {
        setDashboardBusy(false)
        setDashboardLoaded(true)
      }
    }
  }, [profile])

  useEffect(() => {
    if (profile) void loadDashboard()
  }, [profile, loadDashboard])

  const visibleBooks = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return books
    return books.filter((book) =>
      [book.title, book.author, book.category, book.publisher, book.isbn]
        .some((value) => value?.toLowerCase().includes(term)),
    )
  }, [books, search])

  const currentLoans = useMemo(
    () => borrows.filter((borrow) => borrow.status !== 'RETURNED'),
    [borrows],
  )
  const unpaidFines = useMemo(
    () => fines.filter((fine) => fine.status === 'UNPAID'),
    [fines],
  )
  const outstandingTotal = unpaidFines.reduce((total, fine) => total + fine.amount, 0)

  const handleAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAuthError('')
    setAuthBusy(true)
    try {
      const nextProfile = authMode === 'register'
        ? await api.register({
            username: credentials.username.trim(),
            email: credentials.email.trim(),
            password: credentials.password,
            ...(credentials.phone.trim() ? { phone: credentials.phone.trim() } : {}),
          })
        : await api.login({
            username: credentials.username.trim(),
            password: credentials.password,
          })
      setProfile(nextProfile)
      setSessionNotice('')
      setAuthError('')
    } catch (error) {
      setAuthError(errorLabel(error))
    } finally {
      setAuthBusy(false)
    }
  }

  const signOut = () => {
    clearToken()
    setProfile(null)
    setBooks([])
    setBorrows([])
    setFines([])
    setDashboardLoaded(false)
    dashboardRequestId.current += 1
    setFeedback(null)
    setDashboardError('')
  }

  const runAction = async (key: string, operation: () => Promise<unknown>, successMessage: string) => {
    setActionBusy(key)
    setFeedback(null)
    try {
      await operation()
      await loadDashboard()
      setFeedback({ kind: 'success', message: successMessage })
    } catch (error) {
      setFeedback({ kind: 'error', message: errorLabel(error) })
    } finally {
      setActionBusy(null)
    }
  }

  if (sessionBusy) {
    return (
      <main className="loading-screen">
        <div className="brand-mark">A</div>
        <p>Connecting to Archivalia...</p>
      </main>
    )
  }

  if (!profile) {
    return (
      <main className="auth-page">
        <header className="topbar auth-topbar">
          <a className="brand" href="/" aria-label="Archivalia home">
            <span className="brand-mark">A</span>
            <span>ARCHIVALIA</span>
          </a>
          <span className="topbar-note">Your campus library, online</span>
        </header>

        <section className="auth-layout">
          <div className="auth-intro">
            <p className="eyebrow">A quieter place to find your next read</p>
            <h1>Make room for <em>good stories.</em></h1>
            <p className="intro-copy">
              Browse the collection, keep track of borrowed books, and stay on top of due dates from one simple space.
            </p>
            <div className="intro-footnote">
              <span className="dot" />
              Connected to the Archivalia library services
            </div>
          </div>

          <section className="auth-card" aria-labelledby="auth-heading">
            <div className="auth-tabs" role="tablist" aria-label="Account options">
              <button
                className={authMode === 'login' ? 'auth-tab active' : 'auth-tab'}
                onClick={() => { setAuthMode('login'); setAuthError('') }}
                role="tab"
                aria-selected={authMode === 'login'}
                type="button"
              >
                Sign in
              </button>
              <button
                className={authMode === 'register' ? 'auth-tab active' : 'auth-tab'}
                onClick={() => { setAuthMode('register'); setAuthError('') }}
                role="tab"
                aria-selected={authMode === 'register'}
                type="button"
              >
                Create account
              </button>
            </div>
            <div className="auth-card-body">
              <p className="eyebrow">{authMode === 'login' ? 'Welcome back' : 'Join the library'}</p>
              <h2 id="auth-heading">{authMode === 'login' ? 'Sign in to your account' : 'Create your account'}</h2>
              <p className="muted">
                {authMode === 'login'
                  ? 'Use your username or university email.'
                  : 'Registration is available to KL University email accounts.'}
              </p>

              {sessionNotice && (
                <div className={sessionUnavailable ? 'notice error' : 'notice'} role="status">
                  <span>{sessionNotice}</span>
                  {sessionUnavailable && (
                    <button
                      className="text-button"
                      onClick={() => {
                        setSessionBusy(true)
                        setSessionUnavailable(false)
                        setSessionNotice('')
                        void restoreSession()
                      }}
                      type="button"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}

              <form className="auth-form" onSubmit={handleAuth}>
                <label>
                  {authMode === 'login' ? 'Username or email' : 'Username'}
                  <input
                    autoComplete="username"
                    required
                    value={credentials.username}
                    onChange={(event) => setCredentials({ ...credentials, username: event.target.value })}
                    placeholder={authMode === 'login' ? 'e.g. rishi' : 'Choose a username'}
                  />
                </label>
                {authMode === 'register' && (
                  <>
                    <label>
                      University email
                      <input
                        autoComplete="email"
                        type="email"
                        required
                        pattern={'.+@kluniversity\\.in'}
                        title="Use your @kluniversity.in email address."
                        value={credentials.email}
                        onChange={(event) => setCredentials({ ...credentials, email: event.target.value })}
                        placeholder="you@kluniversity.in"
                      />
                    </label>
                    <label>
                      Phone <span className="optional">(optional)</span>
                      <input
                        autoComplete="tel"
                        type="tel"
                        value={credentials.phone}
                        onChange={(event) => setCredentials({ ...credentials, phone: event.target.value })}
                        placeholder="Phone number"
                      />
                    </label>
                  </>
                )}
                <label>
                  Password
                  <input
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                    type="password"
                    required
                    minLength={6}
                    value={credentials.password}
                    onChange={(event) => setCredentials({ ...credentials, password: event.target.value })}
                    placeholder={authMode === 'login' ? 'Your password' : 'At least 6 characters'}
                  />
                </label>
                {authMode === 'register' && (
                  <p className="form-hint">Include uppercase and lowercase letters, a number, and a symbol.</p>
                )}
                {authError && <p className="form-error" role="alert">{authError}</p>}
                <button className="primary-button full-width" type="submit" disabled={authBusy}>
                  {authBusy ? 'Please wait...' : authMode === 'login' ? 'Sign in' : 'Create account'}
                  {!authBusy && <span aria-hidden="true">→</span>}
                </button>
              </form>
              <p className="privacy-note">Your account is secured by Archivalia authentication.</p>
            </div>
          </section>
        </section>
        <footer className="page-footer">ARCHIVALIA <span>·</span> A library for curious minds</footer>
      </main>
    )
  }

  return (
    <div className="dashboard">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Archivalia home">
          <span className="brand-mark">A</span>
          <span>ARCHIVALIA</span>
        </a>
        <div className="account-menu">
          <div className="account-avatar">{profile.username.slice(0, 1).toUpperCase()}</div>
          <div className="account-copy">
            <strong>{profile.username}</strong>
            <span>{profile.email}</span>
          </div>
          <button className="signout-button" onClick={signOut} type="button">Sign out</button>
        </div>
      </header>

      <div className="dashboard-layout">
        <aside className="sidebar">
          <p className="sidebar-label">YOUR LIBRARY</p>
          <nav className="side-nav" aria-label="Library sections">
            <button className={section === 'catalog' ? 'nav-item active' : 'nav-item'} onClick={() => setSection('catalog')} type="button">
              <span className="nav-icon">01</span> Explore books
            </button>
            <button className={section === 'loans' ? 'nav-item active' : 'nav-item'} onClick={() => setSection('loans')} type="button">
              <span className="nav-icon">02</span> My loans
              {currentLoans.length > 0 && <span className="nav-count">{currentLoans.length}</span>}
            </button>
            <button className={section === 'fines' ? 'nav-item active' : 'nav-item'} onClick={() => setSection('fines')} type="button">
              <span className="nav-icon">03</span> Fines
              {unpaidFines.length > 0 && <span className="nav-count warning">{unpaidFines.length}</span>}
            </button>
          </nav>
          <div className="sidebar-note">
            <span className="note-icon">i</span>
            <p>Need help? Visit your campus library desk for account support.</p>
          </div>
          <div className="sidebar-bottom">A LITTLE MORE ROOM TO READ.</div>
        </aside>

        <main className="main-content">
          <div className="welcome-row">
            <div>
              <p className="eyebrow">YOUR READING SPACE</p>
              <h1>Hello, {profile.username}.</h1>
              <p className="muted">A good book is waiting somewhere in the collection.</p>
            </div>
            <button
              className="refresh-button"
              onClick={() => {
                setDashboardBusy(true)
                void loadDashboard()
              }}
              disabled={dashboardBusy}
              type="button"
            >
              <span aria-hidden="true">↻</span> {dashboardBusy ? 'Updating...' : 'Refresh'}
            </button>
          </div>

          <section className="stats-grid" aria-label="Library summary">
            <article className="stat-card">
              <span className="stat-label">Titles in collection</span>
              <strong>{books.length}</strong>
              <span className="stat-foot">Available to browse</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Your current loans</span>
              <strong>{currentLoans.length}</strong>
              <span className="stat-foot">Including reserved books</span>
            </article>
            <article className="stat-card fine-stat">
              <span className="stat-label">Outstanding fines</span>
              <strong>{moneyLabel(outstandingTotal)}</strong>
              <span className="stat-foot">{unpaidFines.length} unpaid {unpaidFines.length === 1 ? 'fine' : 'fines'}</span>
            </article>
          </section>

          {dashboardError && (
            <div className="notice error dashboard-notice" role="alert">
              <span>Could not load all library data: {dashboardError}</span>
              <button
                className="text-button"
                onClick={() => {
                  setDashboardBusy(true)
                  void loadDashboard()
                }}
                type="button"
              >
                Try again
              </button>
            </div>
          )}
          {feedback && <div className={`notice ${feedback.kind}`} role="status">{feedback.message}</div>}

          {section === 'catalog' && (
            <section className="section-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">THE COLLECTION</p>
                  <h2>Explore books</h2>
                </div>
                <label className="search-box">
                  <span aria-hidden="true">⌕</span>
                  <input
                    aria-label="Search books"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search title, author, category..."
                  />
                </label>
              </div>
              {!dashboardLoaded ? (
                <div className="empty-state">Loading the collection...</div>
              ) : visibleBooks.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-mark">A</span>
                  <h3>{search ? 'No matching books' : 'The shelves are quiet'}</h3>
                  <p>{search ? 'Try another title, author, or category.' : 'No books are available in the catalog right now.'}</p>
                </div>
              ) : (
                <div className="book-grid">
                  {visibleBooks.map((book) => (
                    <article className="book-card" key={book.bookId}>
                      <div className="book-cover">
                        <span>{book.title.slice(0, 1).toUpperCase()}</span>
                        {book.cover && <img src={book.cover} alt="" onError={(event) => { event.currentTarget.style.display = 'none' }} />}
                      </div>
                      <div className="book-card-body">
                        <p className="book-category">{book.category || book.type || 'Library collection'}</p>
                        <h3>{book.title}</h3>
                        <p className="book-author">by {book.author}</p>
                        <p className={book.availableCopies > 0 ? 'availability' : 'availability unavailable'}>
                          <span /> {book.availableCopies > 0 ? `${book.availableCopies} available` : 'Currently unavailable'}
                        </p>
                        <button
                          className="secondary-button"
                          disabled={book.availableCopies <= 0 || actionBusy === `reserve-${book.bookId}`}
                          onClick={() => void runAction(
                            `reserve-${book.bookId}`,
                            () => api.reserveBook(profile, book),
                            `${book.title} has been reserved. Collect it from the library to activate the loan.`,
                          )}
                          type="button"
                        >
                          {actionBusy === `reserve-${book.bookId}` ? 'Reserving...' : 'Reserve book'}
                          <span aria-hidden="true">→</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {section === 'loans' && (
            <section className="section-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">YOUR READING LIST</p>
                  <h2>My loans</h2>
                </div>
              </div>
              {!dashboardLoaded ? (
                <div className="empty-state">Loading your loans...</div>
              ) : borrows.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-mark">02</span>
                  <h3>No loans yet</h3>
                  <p>Reserve a book from the collection and it will appear here.</p>
                  <button className="text-button" onClick={() => setSection('catalog')} type="button">Explore books →</button>
                </div>
              ) : (
                <div className="record-list">
                  {borrows.map((borrow) => (
                    <BorrowCard
                      key={borrow.borrowId}
                      borrow={borrow}
                      busy={actionBusy === `borrow-${borrow.borrowId}`}
                      onCollect={() => void runAction(
                        `borrow-${borrow.borrowId}`,
                        () => api.collectBorrow(borrow.borrowId),
                        `${borrow.bookTitle} is now marked as collected.`,
                      )}
                      onReturn={() => void runAction(
                        `borrow-${borrow.borrowId}`,
                        () => api.returnBorrow(borrow.borrowId),
                        `${borrow.bookTitle} has been marked as returned.`,
                      )}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {section === 'fines' && (
            <section className="section-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">ACCOUNT BALANCE</p>
                  <h2>Fines</h2>
                </div>
                <div className="balance-chip">Unpaid total <strong>{moneyLabel(outstandingTotal)}</strong></div>
              </div>
              <div className="demo-payment-note">
                <strong>Demo only.</strong> The current backend marks a fine as paid but does not process a real payment.
              </div>
              {!dashboardLoaded ? (
                <div className="empty-state">Loading your fines...</div>
              ) : fines.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-mark">03</span>
                  <h3>All clear</h3>
                  <p>There are no fines associated with your account.</p>
                </div>
              ) : (
                <div className="record-list">
                  {fines.map((fine) => (
                    <article className="record-card fine-record" key={fine.fineId}>
                      <div className="record-main">
                        <div className="record-icon fine-icon">$</div>
                        <div>
                          <p className="book-category">{fine.reason || 'Library fine'}</p>
                          <h3>{fine.bookTitle || `Borrow #${fine.borrowId}`}</h3>
                          <p className="record-meta">
                            {fine.daysLate ? `${fine.daysLate} days late` : 'Fine'} · {dateLabel(fine.createdAt?.slice(0, 10) ?? null)}
                          </p>
                        </div>
                      </div>
                      <div className="record-actions">
                        <strong className="fine-amount">{moneyLabel(fine.amount)}</strong>
                        <span className={fine.status === 'PAID' ? 'status-pill returned' : 'status-pill overdue'}>
                          {fine.status}
                        </span>
                        {fine.status === 'UNPAID' && (
                          <button
                            className="secondary-button small-button"
                            disabled={actionBusy === `fine-${fine.fineId}`}
                            onClick={() => {
                              if (window.confirm('This demo action only updates the fine record. No money will be charged. Continue?')) {
                                void runAction(
                                  `fine-${fine.fineId}`,
                                  () => api.markFinePaid(fine.fineId),
                                  'Fine record marked as paid (demo only).',
                                )
                              }
                            }}
                            type="button"
                          >
                            {actionBusy === `fine-${fine.fineId}` ? 'Updating...' : 'Mark paid (demo)'}
                          </button>
                        )}
                        {fine.status === 'PAID' && fine.receiptNo && (
                          <span className="receipt-number">Receipt {fine.receiptNo}</span>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          <footer className="dashboard-footer">
            <span>ARCHIVALIA</span>
            <span>Read a little. Learn a lot.</span>
          </footer>
        </main>
      </div>
    </div>
  )
}

function BorrowCard({
  borrow,
  busy,
  onCollect,
  onReturn,
}: {
  borrow: Borrow
  busy: boolean
  onCollect: () => void
  onReturn: () => void
}) {
  const isReserved = borrow.status === 'RESERVED'
  const canReturn = borrow.status === 'ACTIVE' || borrow.status === 'OVERDUE'

  return (
    <article className="record-card">
      <div className="record-main">
        <div className="record-icon book-icon">A</div>
        <div>
          <p className="book-category">Borrow #{borrow.borrowId}</p>
          <h3>{borrow.bookTitle || `Book #${borrow.bookId}`}</h3>
          <p className="record-meta">
            Borrowed {dateLabel(borrow.issueDate)} · Due {dateLabel(borrow.returnDate)}
          </p>
        </div>
      </div>
      <div className="record-actions">
        <span className={`status-pill ${borrow.status.toLowerCase()}`}>{borrow.status}</span>
        {isReserved && (
          <button className="secondary-button small-button" disabled={busy} onClick={onCollect} type="button">
            {busy ? 'Updating...' : 'Mark collected'}
          </button>
        )}
        {canReturn && (
          <button className="secondary-button small-button" disabled={busy} onClick={onReturn} type="button">
            {busy ? 'Updating...' : 'Return book'}
          </button>
        )}
      </div>
    </article>
  )
}

export default App
