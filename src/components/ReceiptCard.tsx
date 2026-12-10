import { Image, StyleSheet, Text, View } from 'react-native';
import type { Order, Payment, Sale, SaleResult } from '../types/pos';
import { peso } from '../utils/money';

type ReceiptLine = {
  id: string;
  name: string;
  variant: string;
  quantity: number;
  amount: number;
};

export type ReceiptData = {
  number: string;
  date: string;
  cashier: string;
  items: ReceiptLine[];
  subtotal: number;
  discount: number;
  discountPercent: number;
  total: number;
  payment: Payment;
  received: number;
  change: number;
  awaitingSync: boolean;
};

const paymentNames: Record<Payment, string> = {
  cash: 'Cash',
  gcash: 'GCash',
  maya: 'Maya',
  card: 'Card',
};

export function receiptFromSale(sale: Sale): ReceiptData {
  return {
    number: String(sale.receipt_number),
    date: sale.recorded_at,
    cashier: sale.cashier_name,
    items: sale.sale_items.map(item => ({
      id: item.id,
      name: item.product_name,
      variant: item.variant,
      quantity: item.quantity,
      amount: item.line_total_minor,
    })),
    subtotal: sale.subtotal_minor,
    discount: sale.discount_minor,
    discountPercent: sale.discount_percent,
    total: sale.total_minor,
    payment: sale.payment_method,
    received: sale.paid_minor,
    change: sale.change_minor,
    awaitingSync: false,
  };
}

export function receiptFromOrder(order: Order, result: SaleResult | null, cashier: string): ReceiptData {
  const items = order.lines.map(({ product, quantity }) => ({
    id: product.id,
    name: product.name,
    variant: product.variant,
    quantity,
    amount: product.price_minor * quantity,
  }));
  const subtotal = items.reduce((sum, line) => sum + line.amount, 0);
  const total = result?.total_minor ?? order.total;
  return {
    number: result ? String(result.receipt_number) : 'Pending sync',
    date: order.reportedAt,
    cashier,
    items,
    subtotal,
    discount: subtotal - total,
    discountPercent: order.discount,
    total,
    payment: order.payment,
    received: order.paid,
    change: order.paid - total,
    awaitingSync: !result,
  };
}

function ReceiptRow({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={s.row}>
      <Text style={[s.label, bold && s.bold]}>{label}</Text>
      <Text style={[s.value, bold && s.bold]}>{value}</Text>
    </View>
  );
}

export function ReceiptCard({ receipt }: { receipt: ReceiptData }) {
  const timestamp = new Date(receipt.date);
  const date = timestamp.toLocaleDateString('en-US', {
    month: '2-digit', day: '2-digit', year: 'numeric', timeZone: 'Asia/Manila',
  });
  const time = timestamp.toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Manila',
  });

  return (
    <View style={s.paper}>
      <View style={s.header}>
        <Image
          accessibilityLabel="Hungry Villains logo"
          source={require('../../assets/images/hungry villains logo.png')}
          style={s.logo}
          resizeMode="contain"
        />
        <Text style={s.brand}>HUNGRY VILLAINS</Text>
        <Text style={s.tagline}>GOOD FOOD. SMOOTH SERVICE.</Text>
      </View>

      <View style={s.rule} />
      <Text style={s.receiptTitle}>RECEIPT</Text>
      <ReceiptRow label="Receipt No." value={receipt.number} />
      <ReceiptRow label="Date" value={date} />
      <ReceiptRow label="Time" value={time} />
      <ReceiptRow label="Cashier" value={receipt.cashier} />

      <View style={s.rule} />
      <Text style={s.section}>ORDER DETAILS</Text>
      {receipt.items.map(item => (
        <View key={item.id} style={s.itemRow}>
          <View style={s.itemDescription}>
            <Text style={s.itemName}>{item.name}{item.variant ? ` (${item.variant})` : ''} × {item.quantity}</Text>
          </View>
          <Text style={s.amount}>{peso(item.amount)}</Text>
        </View>
      ))}

      <View style={s.rule} />
      <ReceiptRow label="Subtotal" value={peso(receipt.subtotal)} />
      {receipt.discount > 0 && (
        <ReceiptRow label={`Discount (${receipt.discountPercent}%)`} value={`−${peso(receipt.discount)}`} />
      )}
      <View style={s.totalRow}>
        <Text style={s.totalLabel}>TOTAL</Text>
        <Text style={s.totalValue}>{peso(receipt.total)}</Text>
      </View>

      <View style={s.rule} />
      <Text style={s.section}>PAYMENT DETAILS</Text>
      <ReceiptRow label="Payment Method" value={paymentNames[receipt.payment]} />
      <ReceiptRow label={receipt.payment === 'cash' ? 'Cash Received' : 'Amount Received'} value={peso(receipt.received)} />
      <ReceiptRow label="Change" value={peso(receipt.change)} />

      <View style={s.rule} />
      {receipt.awaitingSync && <Text style={s.pending}>LOCAL RECEIPT · AWAITING SYNC</Text>}
      <Text style={s.thanks}>Thank you for your purchase!</Text>
      <Text style={s.footer}>Please keep your receipt.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  paper: { width: '100%', maxWidth: 380, alignSelf: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: '#d6d2cb', borderRadius: 7, padding: 20, gap: 9 },
  header: { alignItems: 'center', gap: 5, paddingBottom: 4 },
  logo: { width: 76, height: 76, borderRadius: 8 },
  brand: { color: '#20201e', letterSpacing: 0.8, fontSize: 20, textAlign: 'center', fontWeight: '900' },
  tagline: { fontSize: 10, fontWeight: '700', letterSpacing: 1.3, color: '#55544e', textAlign: 'center' },
  receiptTitle: { fontSize: 18, color: '#20201e', fontWeight: '800', textAlign: 'center', marginVertical: 4, letterSpacing: 2 },
  rule: { borderBottomWidth: 1, borderBottomColor: '#bdbab3', borderStyle: 'dashed', marginVertical: 5 },
  section: { fontSize: 12, fontWeight: '800', color: '#20201e', letterSpacing: 0.7, marginBottom: 3 },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  label: { fontSize: 12, color: '#5b5953', flex: 1 },
  value: { fontSize: 12, color: '#20201e', textAlign: 'right', flex: 1, fontWeight: '600' },
  bold: { fontWeight: '800', color: '#20201e' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 9, paddingVertical: 3 },
  itemDescription: { flex: 1, minWidth: 0 },
  itemName: { fontSize: 13, color: '#20201e', lineHeight: 18 },
  amount: { fontSize: 13, color: '#20201e', fontWeight: '600', textAlign: 'right' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: '#e5e2dc', paddingTop: 10, marginTop: 3 },
  totalLabel: { fontWeight: '900', fontSize: 16, color: '#20201e' },
  totalValue: { fontWeight: '900', fontSize: 23, color: '#20201e', textAlign: 'right' },
  pending: { fontSize: 10, fontWeight: '800', color: '#8a5600', textAlign: 'center', letterSpacing: 0.7 },
  thanks: { fontSize: 13, fontWeight: '700', textAlign: 'center', color: '#20201e', marginTop: 4 },
  footer: { fontSize: 11, textAlign: 'center', color: '#686762' },
});
