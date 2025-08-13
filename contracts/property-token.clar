;; Property Token Contract
;; Clarity v2
;; Manages tokenized shares for multiple commercial properties, including minting, transferring with restrictions, burning, and admin controls.
;; Supports per-property token supplies and balances for fractional ownership.
;; Includes whitelisting for compliance (e.g., KYC/AML restrictions on transfers).

(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INSUFFICIENT-BALANCE u101)
(define-constant ERR-PROPERTY-NOT-FOUND u102)
(define-constant ERR-MAX-SUPPLY-REACHED u103)
(define-constant ERR-PAUSED u104)
(define-constant ERR-ZERO-ADDRESS u105)
(define-constant ERR-NOT-WHITELISTED u106)
(define-constant ERR-INVALID-PROPERTY-ID u107)
(define-constant ERR-ALREADY-EXISTS u108)
(define-constant ERR-ZERO-AMOUNT u109)

;; Token metadata (global, but tokens are per-property)
(define-constant TOKEN-NAME "PropertyShare Token")
(define-constant TOKEN-SYMBOL "PST")
(define-constant TOKEN-DECIMALS u6)

;; Admin and contract state
(define-data-var admin principal tx-sender)
(define-data-var paused bool false)
(define-data-var next-property-id uint u1) ;; Auto-incrementing ID for properties

;; Property data: map from property-id to details
(define-map properties uint {
  name: (string-ascii 64),
  description: (string-ascii 256),
  max-supply: uint,
  total-supply: uint,
  owner: principal ;; Original property owner/admin
})

;; Balances: map from (principal, property-id) to uint
(define-map balances { owner: principal, property-id: uint } uint)

;; Whitelist: map from principal to bool (for transfer restrictions)
(define-map whitelist principal bool)

;; Private helper: is-admin
(define-private (is-admin)
  (is-eq tx-sender (var-get admin))
)

;; Private helper: ensure not paused
(define-private (ensure-not-paused)
  (asserts! (not (var-get paused)) (err ERR-PAUSED))
)

;; Private helper: is-whitelisted
(define-private (is-whitelisted (user principal))
  (default-to false (map-get? whitelist user))
)

;; Transfer admin rights
(define-public (transfer-admin (new-admin principal))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (not (is-eq new-admin 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (var-set admin new-admin)
    (print { event: "admin-transferred", new-admin: new-admin })
    (ok true)
  )
)

;; Pause/unpause the contract
(define-public (set-paused (pause bool))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (var-set paused pause)
    (print { event: "paused-set", paused: pause })
    (ok pause)
  )
)

;; Add a new property
(define-public (add-property (name (string-ascii 64)) (description (string-ascii 256)) (max-supply uint) (owner principal))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (> max-supply u0) (err ERR-ZERO-AMOUNT))
    (let ((property-id (var-get next-property-id)))
      (asserts! (is-none (map-get? properties property-id)) (err ERR-ALREADY-EXISTS))
      (map-set properties property-id {
        name: name,
        description: description,
        max-supply: max-supply,
        total-supply: u0,
        owner: owner
      })
      (var-set next-property-id (+ property-id u1))
      (print { event: "property-added", property-id: property-id, name: name })
      (ok property-id)
    )
  )
)

;; Mint shares for a property
(define-public (mint (property-id uint) (recipient principal) (amount uint))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (not (is-eq recipient 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (asserts! (> amount u0) (err ERR-ZERO-AMOUNT))
    (match (map-get? properties property-id)
      prop
      (let ((new-supply (+ (get total-supply prop) amount)))
        (asserts! (<= new-supply (get max-supply prop)) (err ERR-MAX-SUPPLY-REACHED))
        (map-set properties property-id (merge prop { total-supply: new-supply }))
        (let ((key { owner: recipient, property-id: property-id }))
          (map-set balances key (+ amount (default-to u0 (map-get? balances key)))))
        (print { event: "minted", property-id: property-id, recipient: recipient, amount: amount })
        (ok true)
      )
      (err ERR-PROPERTY-NOT-FOUND)
    )
  )
)

;; Burn shares
(define-public (burn (property-id uint) (amount uint))
  (begin
    (ensure-not-paused)
    (asserts! (> amount u0) (err ERR-ZERO-AMOUNT))
    (match (map-get? properties property-id)
      prop
      (let ((key { owner: tx-sender, property-id: property-id })
            (balance (default-to u0 (map-get? balances { owner: tx-sender, property-id: property-id }))))
        (asserts! (>= balance amount) (err ERR-INSUFFICIENT-BALANCE))
        (map-set balances key (- balance amount))
        (map-set properties property-id (merge prop { total-supply: (- (get total-supply prop) amount) }))
        (print { event: "burned", property-id: property-id, burner: tx-sender, amount: amount })
        (ok true)
      )
      (err ERR-PROPERTY-NOT-FOUND)
    )
  )
)

;; Transfer shares (with whitelist restriction for compliance)
(define-public (transfer (property-id uint) (recipient principal) (amount uint))
  (begin
    (ensure-not-paused)
    (asserts! (not (is-eq recipient 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (asserts! (> amount u0) (err ERR-ZERO-AMOUNT))
    (asserts! (is-whitelisted recipient) (err ERR-NOT-WHITELISTED)) ;; Compliance check
    (match (map-get? properties property-id)
      prop
      (let ((sender-key { owner: tx-sender, property-id: property-id })
            (sender-balance (default-to u0 (map-get? balances { owner: tx-sender, property-id: property-id }))))
        (asserts! (>= sender-balance amount) (err ERR-INSUFFICIENT-BALANCE))
        (map-set balances sender-key (- sender-balance amount))
        (let ((recip-key { owner: recipient, property-id: property-id }))
          (map-set balances recip-key (+ amount (default-to u0 (map-get? balances recip-key)))))
        (print { event: "transferred", property-id: property-id, from: tx-sender, to: recipient, amount: amount })
        (ok true)
      )
      (err ERR-PROPERTY-NOT-FOUND)
    )
  )
)

;; Add/remove from whitelist
(define-public (update-whitelist (user principal) (allowed bool))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (map-set whitelist user allowed)
    (print { event: "whitelist-updated", user: user, allowed: allowed })
    (ok true)
  )
)

;; Read-only: get balance for a property
(define-read-only (get-balance (account principal) (property-id uint))
  (ok (default-to u0 (map-get? balances { owner: account, property-id: property-id })))
)

;; Read-only: get property details
(define-read-only (get-property (property-id uint))
  (ok (map-get? properties property-id))
)

;; Read-only: get total supply for a property
(define-read-only (get-total-supply (property-id uint))
  (match (map-get? properties property-id)
    prop (ok (get total-supply prop))
    (err ERR-PROPERTY-NOT-FOUND)
  )
)

;; Read-only: get max supply for a property
(define-read-only (get-max-supply (property-id uint))
  (match (map-get? properties property-id)
    prop (ok (get max-supply prop))
    (err ERR-PROPERTY-NOT-FOUND)
  )
)

;; Read-only: get admin
(define-read-only (get-admin)
  (ok (var-get admin))
)

;; Read-only: check if paused
(define-read-only (is-paused)
  (ok (var-get paused))
)

;; Read-only: check if whitelisted
(define-read-only (get-whitelisted (user principal))
  (ok (is-whitelisted user))
)

;; Read-only: get next property ID
(define-read-only (get-next-property-id)
  (ok (var-get next-property-id))
)