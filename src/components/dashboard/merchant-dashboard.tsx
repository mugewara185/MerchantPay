"use client";

import { useCallback, useEffect, useState } from "react";

import {
  createCustomer,
  fetchCustomers,
  fetchDashboardSummary,
  fetchMerchantProfile,
  fetchOrderById,
  fetchOrders,
  saveMerchantProfile,
} from "@/components/dashboard/api-client";
import { CreateOrderForm } from "@/components/dashboard/create-order-form";
import { OrderDetailsModal } from "@/components/dashboard/order-details-modal";
import { OrderStatusBadge } from "@/components/dashboard/status-badge";
import type {
  Customer,
  DashboardSummary,
  MerchantProfile,
  Order,
  OrderStatus,
  PaginationMeta,
} from "@/components/dashboard/types";
import { formatSgdFromCents } from "@/lib/money/sgd";

type TabId = "overview" | "orders" | "new-order" | "customers" | "merchant";

const EMPTY_PAGINATION: PaginationMeta = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0,
};

export function MerchantDashboard() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [merchant, setMerchant] = useState<MerchantProfile | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersPagination, setOrdersPagination] =
    useState<PaginationMeta>(EMPTY_PAGINATION);
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | "">(
    "",
  );
  const [ordersPage, setOrdersPage] = useState(1);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [allCustomersForOrder, setAllCustomersForOrder] = useState<Customer[]>(
    [],
  );
  const [customersPagination, setCustomersPagination] =
    useState<PaginationMeta>(EMPTY_PAGINATION);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customersPage, setCustomersPage] = useState(1);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Add customer form state
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerMobile, setNewCustomerMobile] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");
  const [savingCustomer, setSavingCustomer] = useState(false);

  // Merchant profile form state
  const [merchantName, setMerchantName] = useState("");
  const [merchantDisplayName, setMerchantDisplayName] = useState("");
  const [merchantContact, setMerchantContact] = useState("");
  const [merchantEmail, setMerchantEmail] = useState("");
  const [payNowEnabled, setPayNowEnabled] = useState(false);
  const [payNowUen, setPayNowUen] = useState("");
  const [payNowMobile, setPayNowMobile] = useState("");
  const [payNowDisplayName, setPayNowDisplayName] = useState("");
  const [savingMerchant, setSavingMerchant] = useState(false);

  const loadCoreData = useCallback(async () => {
    setLoading(true);
    setGlobalError(null);
    try {
      const [merchantData, summaryData, customerLookup] = await Promise.all([
        fetchMerchantProfile(),
        fetchDashboardSummary(),
        fetchCustomers({ page: 1, limit: 100 }),
      ]);

      setMerchant(merchantData);
      setMerchantName(merchantData.name);
      setMerchantDisplayName(merchantData.displayName);
      setMerchantContact(merchantData.contactNumber);
      setMerchantEmail(merchantData.email ?? "");
      setPayNowEnabled(merchantData.payNowConfig.enabled);
      setPayNowUen(merchantData.payNowConfig.uen ?? "");
      setPayNowMobile(merchantData.payNowConfig.mobileNumber ?? "");
      setPayNowDisplayName(merchantData.payNowConfig.displayName ?? "");

      setSummary(summaryData);
      setAllCustomersForOrder(customerLookup.data);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : "Failed to load dashboard data",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      const result = await fetchOrders({
        page: ordersPage,
        limit: 10,
        status: orderStatusFilter,
      });
      setOrders(result.data);
      setOrdersPagination(result.pagination);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : "Failed to load orders",
      );
    }
  }, [ordersPage, orderStatusFilter]);

  const loadCustomers = useCallback(async () => {
    try {
      const result = await fetchCustomers({
        page: customersPage,
        limit: 10,
        search: customerSearch,
      });
      setCustomers(result.data);
      setCustomersPagination(result.pagination);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : "Failed to load customers",
      );
    }
  }, [customersPage, customerSearch]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchMerchantProfile(),
      fetchDashboardSummary(),
      fetchCustomers({ page: 1, limit: 100 }),
    ])
      .then(([merchantData, summaryData, customerLookup]) => {
        if (!active) return;
        setMerchant(merchantData);
        setMerchantName(merchantData.name);
        setMerchantDisplayName(merchantData.displayName);
        setMerchantContact(merchantData.contactNumber);
        setMerchantEmail(merchantData.email ?? "");
        setPayNowEnabled(merchantData.payNowConfig.enabled);
        setPayNowUen(merchantData.payNowConfig.uen ?? "");
        setPayNowMobile(merchantData.payNowConfig.mobileNumber ?? "");
        setPayNowDisplayName(merchantData.payNowConfig.displayName ?? "");

        setSummary(summaryData);
        setAllCustomersForOrder(customerLookup.data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setGlobalError(
          err instanceof Error ? err.message : "Failed to load dashboard data",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchOrders({
      page: ordersPage,
      limit: 10,
      status: orderStatusFilter,
    })
      .then((result) => {
        if (!active) return;
        setOrders(result.data);
        setOrdersPagination(result.pagination);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setGlobalError(
          err instanceof Error ? err.message : "Failed to load orders",
        );
      });

    return () => {
      active = false;
    };
  }, [ordersPage, orderStatusFilter]);

  useEffect(() => {
    let active = true;
    fetchCustomers({
      page: customersPage,
      limit: 10,
      search: customerSearch,
    })
      .then((result) => {
        if (!active) return;
        setCustomers(result.data);
        setCustomersPagination(result.pagination);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setGlobalError(
          err instanceof Error ? err.message : "Failed to load customers",
        );
      });

    return () => {
      active = false;
    };
  }, [customersPage, customerSearch]);

  async function handleOpenOrder(orderId: string) {
    try {
      const freshOrder = await fetchOrderById(orderId);
      setSelectedOrder(freshOrder);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : "Failed to load order details",
      );
    }
  }

  async function handleOrderCreated(created: Order) {
    setNotice(`Order ${created.orderReference} created.`);
    setSelectedOrder(created);
    setActiveTab("orders");
    await Promise.all([loadCoreData(), loadOrders()]);
  }

  async function handleOrderUpdated(updated: Order) {
    setSelectedOrder(updated);
    setNotice(`Order ${updated.orderReference} updated (${updated.status}).`);
    await Promise.all([loadCoreData(), loadOrders()]);
  }

  async function handleCreateCustomer(event: React.FormEvent) {
    event.preventDefault();
    setSavingCustomer(true);
    setGlobalError(null);
    setNotice(null);

    try {
      const created = await createCustomer({
        name: newCustomerName.trim(),
        mobileNumber: newCustomerMobile.trim(),
        ...(newCustomerEmail.trim() ? { email: newCustomerEmail.trim() } : {}),
      });
      setNewCustomerName("");
      setNewCustomerMobile("");
      setNewCustomerEmail("");
      setNotice(`Customer ${created.name} added.`);
      setCustomersPage(1);
      await Promise.all([loadCustomers(), loadCoreData()]);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : "Failed to create customer",
      );
    } finally {
      setSavingCustomer(false);
    }
  }

  async function handleSaveMerchant(event: React.FormEvent) {
    event.preventDefault();
    setSavingMerchant(true);
    setGlobalError(null);
    setNotice(null);

    try {
      const saved = await saveMerchantProfile({
        name: merchantName.trim(),
        displayName: merchantDisplayName.trim(),
        contactNumber: merchantContact.trim(),
        ...(merchantEmail.trim() ? { email: merchantEmail.trim() } : {}),
        payNowConfig: {
          enabled: payNowEnabled,
          ...(payNowUen.trim() ? { uen: payNowUen.trim() } : {}),
          ...(payNowMobile.trim()
            ? { mobileNumber: payNowMobile.trim() }
            : {}),
          ...(payNowDisplayName.trim()
            ? { displayName: payNowDisplayName.trim() }
            : {}),
        },
      });
      setMerchant(saved);
      setNotice("Merchant profile saved.");
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : "Failed to save merchant profile",
      );
    } finally {
      setSavingMerchant(false);
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">MerchantPay · Singapore Bakery</p>
          <h1 className="brand-title">
            {merchant?.configured
              ? merchant.displayName
              : "Home Bakery Merchant Dashboard"}
          </h1>
          <p className="muted-text">
            {merchant?.configured
              ? `${merchant.name} · ${merchant.contactNumber} · ${merchant.currency}`
              : "Merchant profile not configured yet. Set up your bakery profile to get started."}
          </p>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setActiveTab("new-order")}
          >
            + New Order
          </button>
        </div>
      </header>

      <nav className="tabs" aria-label="Dashboard sections">
        {(
          [
            ["overview", "Overview"],
            ["orders", "Orders"],
            ["new-order", "Create Order"],
            ["customers", "Customers"],
            ["merchant", "Merchant Profile"],
          ] as Array<[TabId, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={activeTab === id ? "tab tab-active" : "tab"}
            onClick={() => {
              setNotice(null);
              setActiveTab(id);
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {globalError && <p className="alert alert-error">{globalError}</p>}
      {notice && <p className="alert alert-success">{notice}</p>}

      {loading && !summary ? (
        <section className="panel">
          <p className="muted-text">Loading bakery workspace...</p>
        </section>
      ) : (
        <>
          {activeTab === "overview" && (
            <div className="stack-lg">
              <section className="stats-grid" aria-label="Order summary">
                <div className="stat-card">
                  <span className="stat-label">Total Orders</span>
                  <strong className="stat-value">
                    {summary?.totalOrders ?? 0}
                  </strong>
                  <span className="muted-text">All recorded bakery orders</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Active Orders</span>
                  <strong className="stat-value">
                    {summary?.activeOrders ?? 0}
                  </strong>
                  <span className="muted-text">
                    Draft, confirmed &amp; awaiting payment
                  </span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Completed Orders</span>
                  <strong className="stat-value">
                    {summary?.completedOrders ?? 0}
                  </strong>
                  <span className="muted-text">Fulfilled bakery orders</span>
                </div>
              </section>

              <section className="panel">
                <div className="panel-header">
                  <div>
                    <h2>Recent Orders</h2>
                    <p className="muted-text">
                      Latest orders across your bakery. Click any order to view
                      details or update status.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setActiveTab("orders")}
                  >
                    View All Orders
                  </button>
                </div>

                {!summary || summary.recentOrders.length === 0 ? (
                  <p className="muted-text">
                    No orders yet. Create your first bakery order to see it
                    here.
                  </p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Reference</th>
                          <th>Customer</th>
                          <th>Items</th>
                          <th className="num">Total (SGD)</th>
                          <th>Status</th>
                          <th>Created</th>
                          <th className="num">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summary.recentOrders.map((order) => (
                          <tr key={order.id}>
                            <td className="mono-ref">{order.orderReference}</td>
                            <td>
                              <div>{order.customer?.name ?? "Unknown"}</div>
                              <div className="muted-text small-text">
                                {order.customer?.mobileNumber ?? "—"}
                              </div>
                            </td>
                            <td>{order.items.length}</td>
                            <td className="num">
                              {formatSgdFromCents(order.totalAmountCents)}
                            </td>
                            <td>
                              <OrderStatusBadge status={order.status} />
                            </td>
                            <td className="small-text">
                              {new Date(order.createdAt).toLocaleDateString(
                                "en-SG",
                              )}
                            </td>
                            <td className="num">
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => void handleOpenOrder(order.id)}
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === "orders" && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Orders</h2>
                  <p className="muted-text">
                    Manage bakery orders and transition order lifecycle states.
                  </p>
                </div>
                <div className="filter-row">
                  <label htmlFor="orders-status-filter" className="sr-only">
                    Filter by status
                  </label>
                  <select
                    id="orders-status-filter"
                    className="input"
                    value={orderStatusFilter}
                    onChange={(e) => {
                      setOrderStatusFilter(
                        e.target.value as OrderStatus | "",
                      );
                      setOrdersPage(1);
                    }}
                  >
                    <option value="">All Statuses</option>
                    <option value="DRAFT">Draft</option>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="AWAITING_PAYMENT">Awaiting Payment</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>
              </div>

              {orders.length === 0 ? (
                <p className="muted-text">No matching orders found.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Reference</th>
                        <th>Customer</th>
                        <th>Items</th>
                        <th className="num">Total (SGD)</th>
                        <th>Status</th>
                        <th>Created</th>
                        <th className="num">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order) => (
                        <tr key={order.id}>
                          <td className="mono-ref">{order.orderReference}</td>
                          <td>
                            <div>{order.customer?.name ?? "Unknown"}</div>
                            <div className="muted-text small-text">
                              {order.customer?.mobileNumber ?? "—"}
                            </div>
                          </td>
                          <td>{order.items.length}</td>
                          <td className="num">
                            {formatSgdFromCents(order.totalAmountCents)}
                          </td>
                          <td>
                            <OrderStatusBadge status={order.status} />
                          </td>
                          <td className="small-text">
                            {new Date(order.createdAt).toLocaleDateString(
                              "en-SG",
                            )}
                          </td>
                          <td className="num">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => void handleOpenOrder(order.id)}
                            >
                              Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="pagination-row">
                <span className="muted-text small-text">
                  Page {ordersPagination.page} of{" "}
                  {Math.max(ordersPagination.totalPages, 1)} (
                  {ordersPagination.total} total)
                </span>
                <div className="action-row">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={ordersPage <= 1}
                    onClick={() => setOrdersPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={ordersPage >= ordersPagination.totalPages}
                    onClick={() => setOrdersPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>
          )}

          {activeTab === "new-order" && (
            <CreateOrderForm
              customers={allCustomersForOrder}
              onOrderCreated={(created) => void handleOrderCreated(created)}
              onGoToCustomers={() => setActiveTab("customers")}
            />
          )}

          {activeTab === "customers" && (
            <div className="stack-lg">
              <section className="panel">
                <h2>Add Customer</h2>
                <form onSubmit={handleCreateCustomer} className="form-grid-3">
                  <div className="field">
                    <label htmlFor="cust-name" className="field-label">
                      Name
                    </label>
                    <input
                      id="cust-name"
                      type="text"
                      className="input"
                      placeholder="e.g. Mei Ling Tan"
                      value={newCustomerName}
                      onChange={(e) => setNewCustomerName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="cust-mobile" className="field-label">
                      Mobile Number
                    </label>
                    <input
                      id="cust-mobile"
                      type="text"
                      className="input"
                      placeholder="e.g. +6591234567"
                      value={newCustomerMobile}
                      onChange={(e) => setNewCustomerMobile(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="cust-email" className="field-label">
                      Email (optional)
                    </label>
                    <input
                      id="cust-email"
                      type="email"
                      className="input"
                      placeholder="meiling@example.com"
                      value={newCustomerEmail}
                      onChange={(e) => setNewCustomerEmail(e.target.value)}
                    />
                  </div>
                  <div className="form-actions-full">
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={savingCustomer}
                    >
                      {savingCustomer ? "Adding..." : "Add Customer"}
                    </button>
                  </div>
                </form>
              </section>

              <section className="panel">
                <div className="panel-header">
                  <h2>Customers</h2>
                  <input
                    type="search"
                    className="input search-input"
                    placeholder="Search name or mobile..."
                    value={customerSearch}
                    onChange={(e) => {
                      setCustomerSearch(e.target.value);
                      setCustomersPage(1);
                    }}
                  />
                </div>

                {customers.length === 0 ? (
                  <p className="muted-text">No customers found.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Mobile Number</th>
                          <th>Email</th>
                          <th>Added</th>
                        </tr>
                      </thead>
                      <tbody>
                        {customers.map((customer) => (
                          <tr key={customer.id}>
                            <td>
                              <strong>{customer.name}</strong>
                            </td>
                            <td className="mono-ref">
                              {customer.mobileNumber}
                            </td>
                            <td className="muted-text">
                              {customer.email ?? "—"}
                            </td>
                            <td className="small-text">
                              {new Date(customer.createdAt).toLocaleDateString(
                                "en-SG",
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="pagination-row">
                  <span className="muted-text small-text">
                    Page {customersPagination.page} of{" "}
                    {Math.max(customersPagination.totalPages, 1)} (
                    {customersPagination.total} total)
                  </span>
                  <div className="action-row">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={customersPage <= 1}
                      onClick={() =>
                        setCustomersPage((p) => Math.max(1, p - 1))
                      }
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={customersPage >= customersPagination.totalPages}
                      onClick={() => setCustomersPage((p) => p + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeTab === "merchant" && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Merchant Profile</h2>
                  <p className="muted-text">
                    Single-merchant profile for your Singapore home bakery.
                  </p>
                </div>
                <span
                  className={
                    merchant?.configured
                      ? "badge badge-completed"
                      : "badge badge-draft"
                  }
                >
                  {merchant?.configured ? "Configured" : "Not Configured"}
                </span>
              </div>

              <form onSubmit={handleSaveMerchant} className="stack-lg">
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="merchant-name" className="field-label">
                      Legal / Registered Name
                    </label>
                    <input
                      id="merchant-name"
                      type="text"
                      className="input"
                      placeholder="e.g. Warm Crumb Home Bakery"
                      value={merchantName}
                      onChange={(e) => setMerchantName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label
                      htmlFor="merchant-display-name"
                      className="field-label"
                    >
                      Display Name
                    </label>
                    <input
                      id="merchant-display-name"
                      type="text"
                      className="input"
                      placeholder="e.g. Warm Crumb Bakes"
                      value={merchantDisplayName}
                      onChange={(e) => setMerchantDisplayName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="merchant-contact" className="field-label">
                      Contact Number
                    </label>
                    <input
                      id="merchant-contact"
                      type="text"
                      className="input"
                      placeholder="e.g. +6598765432"
                      value={merchantContact}
                      onChange={(e) => setMerchantContact(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="merchant-email" className="field-label">
                      Email (optional)
                    </label>
                    <input
                      id="merchant-email"
                      type="email"
                      className="input"
                      placeholder="orders@warmcrumb.sg"
                      value={merchantEmail}
                      onChange={(e) => setMerchantEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="placeholder-box">
                  <div className="panel-header">
                    <div>
                      <h3>PayNow Configuration (Placeholder)</h3>
                      <p className="muted-text small-text">
                        Stored as configuration placeholders only. Banking and
                        PayNow QR integrations are out of scope for M1.
                      </p>
                    </div>
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={payNowEnabled}
                        onChange={(e) => setPayNowEnabled(e.target.checked)}
                      />
                      <span>Enable placeholder</span>
                    </label>
                  </div>

                  <div className="form-grid-3">
                    <div className="field">
                      <label htmlFor="paynow-uen" className="field-label">
                        PayNow UEN
                      </label>
                      <input
                        id="paynow-uen"
                        type="text"
                        className="input"
                        placeholder="Optional UEN"
                        value={payNowUen}
                        onChange={(e) => setPayNowUen(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="paynow-mobile" className="field-label">
                        PayNow Mobile
                      </label>
                      <input
                        id="paynow-mobile"
                        type="text"
                        className="input"
                        placeholder="Optional mobile"
                        value={payNowMobile}
                        onChange={(e) => setPayNowMobile(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="paynow-display" className="field-label">
                        PayNow Display Name
                      </label>
                      <input
                        id="paynow-display"
                        type="text"
                        className="input"
                        placeholder="Optional PayNow name"
                        value={payNowDisplayName}
                        onChange={(e) => setPayNowDisplayName(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="form-footer">
                  <span className="muted-text">Currency: SGD (fixed)</span>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={savingMerchant}
                  >
                    {savingMerchant ? "Saving..." : "Save Merchant Profile"}
                  </button>
                </div>
              </form>
            </section>
          )}
        </>
      )}

      {selectedOrder && (
        <OrderDetailsModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onOrderUpdated={(updated) => void handleOrderUpdated(updated)}
        />
      )}
    </div>
  );
}
