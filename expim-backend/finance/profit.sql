-- Only journal amounts enter the totals. Joins below are many-to-one.
SELECT v.sku, p.name, c.market, a.category, a.title, e.date, CASE WHEN %s THEN l.public_id END AS line_id, d.kind, l.quantity, p.public_id,
       SUM(CASE WHEN j.debit THEN j.amount ELSE -j.amount END) AS net
FROM finance_posting j
JOIN finance_entry e ON e.id=j.entry_id
JOIN finance_account a ON a.id=j.account_id
JOIN inventory_line l ON l.id=e.line_id
JOIN inventory_document d ON d.id=l.document_id
JOIN catalog_variant v ON v.id=l.variant_id
JOIN catalog_product p ON p.id=v.product_id
LEFT JOIN catalog_cabinet c ON c.id=d.cabinet_id
WHERE e.date BETWEEN %s AND %s AND a.category IN ('revenue','cogs','expense')
AND (%s::text IS NULL OR c.market=%s) AND (%s::text[] IS NULL OR v.sku=ANY(%s))
GROUP BY 1,2,3,4,5,6,7,8,9,10
UNION ALL
SELECT NULL,NULL,NULL,'stock',NULL,NULL,NULL,NULL,NULL,NULL,COALESCE(SUM(CASE WHEN j.debit THEN j.amount ELSE -j.amount END),0)
FROM finance_posting j JOIN finance_entry e ON e.id=j.entry_id
JOIN finance_account a ON a.id=j.account_id
 JOIN inventory_line sl ON sl.id=e.line_id JOIN catalog_variant sv ON sv.id=sl.variant_id
WHERE (%s::text[] IS NULL OR sv.sku=ANY(%s)) AND a.code IN ('1200','1210') AND e.date<=%s
ORDER BY 1,3;
