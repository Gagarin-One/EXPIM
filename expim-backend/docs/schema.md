# EXPIM · Схема прикладных таблиц

Таблицы Django для пользователей, сессий и прав доступа опущены. Каждая диаграмма показывает внешние ключи своего модуля. Символы у концов связи показывают обязательность и кратность.

## Каталог и склады

```mermaid
erDiagram
  catalog_category {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    CharField name
    bigint parent_id FK
  }
  catalog_category |o--o{ catalog_category : parent
  catalog_brand {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    CharField name UK
  }
  catalog_product {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    CharField name
    bigint category_id FK
    bigint brand_id FK
  }
  catalog_category |o--o{ catalog_product : category
  catalog_brand |o--o{ catalog_product : brand
  catalog_variant {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint product_id FK
    CharField sku UK
  }
  catalog_product ||--o{ catalog_variant : product
  catalog_barcode {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint variant_id FK
    CharField code UK
  }
  catalog_variant ||--o{ catalog_barcode : variant
  catalog_attribute {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    CharField name UK
  }
  catalog_attributevalue {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint variant_id FK
    bigint attribute_id FK
    CharField value
  }
  catalog_variant ||--o{ catalog_attributevalue : variant
  catalog_attribute ||--o{ catalog_attributevalue : attribute
  catalog_warehouse {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    CharField code UK
    CharField kind
  }
  catalog_cabinet_warehouses {
    BigAutoField id PK
    bigint cabinet_id FK
    bigint warehouse_id FK
  }
  catalog_cabinet ||--o{ catalog_cabinet_warehouses : cabinet
  catalog_warehouse ||--o{ catalog_cabinet_warehouses : warehouse
  catalog_cabinet {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    CharField market
    CharField code
  }
  catalog_listing {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint cabinet_id FK
    bigint variant_id FK
    CharField external_id
    CharField id_type
  }
  catalog_cabinet ||--o{ catalog_listing : cabinet
  catalog_variant ||--o{ catalog_listing : variant
  catalog_supplier {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    CharField name
  }
```

## Документы, движения и FIFO

```mermaid
erDiagram
  inventory_document {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    CharField kind
    CharField key UK
    CharField fingerprint
    DateTimeField effective_at
    bigint supplier_id FK
    bigint cabinet_id FK
    bigint original_id FK
    CharField actor
    TextField reason
  }
  catalog_supplier |o--o{ inventory_document : supplier
  catalog_cabinet |o--o{ inventory_document : cabinet
  inventory_document |o--o{ inventory_document : original
  inventory_line {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint document_id FK
    bigint variant_id FK
    bigint listing_id FK
    bigint warehouse_id FK
    PositiveIntegerField quantity
    DecimalField unit_price
    bigint original_id FK
  }
  inventory_document ||--o{ inventory_line : document
  catalog_variant ||--o{ inventory_line : variant
  catalog_listing |o--o{ inventory_line : listing
  catalog_warehouse ||--o{ inventory_line : warehouse
  inventory_line |o--o{ inventory_line : original
  inventory_movement {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint line_id FK
    bigint warehouse_id FK
    IntegerField delta
    IntegerField reserved
    bigint reversal_of_id FK
  }
  inventory_line ||--o{ inventory_movement : line
  catalog_warehouse ||--o{ inventory_movement : warehouse
  inventory_movement |o--o| inventory_movement : reversal_of
  inventory_revision {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint variant_id FK
    bigint trigger_id FK
  }
  catalog_variant ||--o{ inventory_revision : variant
  inventory_document ||--o{ inventory_revision : trigger
  inventory_lot {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint revision_id FK
    bigint receipt_id FK
    bigint arrival_id FK
    PositiveIntegerField quantity
    PositiveIntegerField remaining
    DecimalField unit_cost
  }
  inventory_revision ||--o{ inventory_lot : revision
  inventory_line ||--o{ inventory_lot : receipt
  inventory_movement ||--o{ inventory_lot : arrival
  inventory_allocation {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint lot_id FK
    bigint issue_id FK
    PositiveIntegerField quantity
    DecimalField cost
    DecimalField posted
  }
  inventory_lot ||--o{ inventory_allocation : lot
  inventory_movement ||--o{ inventory_allocation : issue
  inventory_balance {
    BigAutoField id PK
    bigint variant_id FK
    bigint warehouse_id FK
    bigint revision_id FK
    PositiveIntegerField quantity
    PositiveIntegerField reserved
    DecimalField value
  }
  catalog_variant ||--o{ inventory_balance : variant
  catalog_warehouse ||--o{ inventory_balance : warehouse
  inventory_revision ||--o{ inventory_balance : revision
```

## Управленческий учёт

```mermaid
erDiagram
  finance_account {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    CharField code UK
    CharField title
    bigint parent_id FK
    BooleanField group
    BooleanField active
    CharField category
  }
  finance_account |o--o{ finance_account : parent
  finance_entry {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint document_id FK
    bigint line_id FK
    CharField key UK
    DateField date
    bigint reversal_of_id FK
    bigint revision_id FK
    xid8 creation_tx
  }
  inventory_document ||--o{ finance_entry : document
  inventory_line ||--o{ finance_entry : line
  finance_entry |o--o| finance_entry : reversal_of
  inventory_revision |o--o{ finance_entry : revision
  finance_posting {
    BigAutoField id PK
    bigint entry_id FK
    bigint account_id FK
    BooleanField debit
    DecimalField amount
  }
  finance_entry ||--o{ finance_posting : entry
  finance_account ||--o{ finance_posting : account
  finance_periodclose {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    DateField through UK
    JSONField snapshot
    CharField actor
  }
  finance_adjustment {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint document_id FK
    bigint period_id FK
    PositiveIntegerField version
    JSONField detail
  }
  inventory_document ||--o{ finance_adjustment : document
  finance_periodclose ||--o{ finance_adjustment : period
  finance_sharedexpense {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    CharField key UK
    DateTimeField date_time
    DecimalField amount
    bigint account_id FK
  }
  finance_account ||--o{ finance_sharedexpense : account
  finance_expenseallocation {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint expense_id FK
    bigint sale_id FK
    bigint document_id FK
    DecimalField amount
  }
  finance_sharedexpense ||--o{ finance_expenseallocation : expense
  inventory_line ||--o{ finance_expenseallocation : sale
  inventory_document |o--o| finance_expenseallocation : document
```

## Загрузка и сверка

```mermaid
erDiagram
  integrations_syncrun {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint cabinet_id FK
    CharField cursor
    CharField status
    TextField error
  }
  catalog_cabinet ||--o{ integrations_syncrun : cabinet
  integrations_importrecord {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint run_id FK
    bigint cabinet_id FK
    CharField external_id
    PositiveIntegerField version
    JSONField payload
    CharField checksum
    bigint document_id FK
  }
  integrations_syncrun ||--o{ integrations_importrecord : run
  catalog_cabinet ||--o{ integrations_importrecord : cabinet
  inventory_document |o--o{ integrations_importrecord : document
  integrations_outbox {
    BigAutoField id PK
    UUIDField public_id UK
    DateTimeField created_at
    bigint document_id FK
    DateTimeField processed_at
  }
  inventory_document ||--o| integrations_outbox : document
```

## Доступ, аудит и повтор запросов

Стандартные таблицы Django показаны здесь только как точки связи. Профиль хранит признак демороли. Группы и разрешения задают права пользователей.

```mermaid
erDiagram
  auth_user ||--o| access_profile : profile
  auth_user ||--o{ access_loginsession : logins
  django_session ||--o| access_loginsession : session
  auth_user ||--o{ access_requestkey : requests
  access_profile {
    bigint user_id FK, UK
    CharField demo_role UK
  }
  access_loginsession {
    bigint user_id FK
    CharField session_id FK, UK
  }
  access_requestkey {
    bigint user_id FK
    CharField key
    CharField fingerprint
    PositiveSmallIntegerField status
    JSONField result
  }
  access_audit {
    CharField actor
    CharField action
    CharField target
    PositiveSmallIntegerField status
  }
```

Пара user_id и key уникальна. Отпечаток запроса отличает повтор той же операции от попытки применить ключ с другими данными. Аудит сохраняет текстовый идентификатор исполнителя. Общие поля Entity в этой сокращённой схеме опущены.
