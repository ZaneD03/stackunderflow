import './WishlistManager.css';

import React, {
    useEffect,
    useState
} from 'react';

import {
    Alert,
    Badge,
    Button,
    Card,
    Col,
    Dropdown,
    Form,
    Modal,
    Row,
    Spinner
} from 'react-bootstrap';

import { useNavigate } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';

import {
    getWishlistDetails,
    createWishlist,
    updateWishlist,
    deleteWishlist,
    addWishlistItem,
    updateWishlistItem,
    deleteWishlistItem,
    purchaseWishlistItem
} from '../api/wishlists';

import {
    parseWishlistPrice,
    formatWishlistPrice,
    getWishlistStatistics
} from '../api/wishlistMoney';

// Validate external product links.

const isValidLink = (value) => {

    try {

        const url = new URL(value);

        return (
            ['http:', 'https:'].includes(url.protocol) &&
            Boolean(url.hostname) &&
            !url.username &&
            !url.password &&
            value.length <= 2048
        );

    }
    catch {

        return false;

    }

};


// Extract backend validation errors.

const getErrorMessage = (error) => {

    if (error?.data?.errors) {

        return Object.values(error.data.errors)
            .flat()
            .join(' ');

    }

    return (
        error?.data?.message ||
        error?.message ||
        'An unexpected error occurred.'
    );

};


export default function WishlistManager({
    wishlistId,
    onWishlistChange
}) {

    const navigate = useNavigate();

    const { logout } = useAuth();

    // ==========================================
    // COMPONENT STATE
    // ==========================================

    const [wishlist, setWishlist] = useState(null);

    const [loading, setLoading] = useState(true);

    const [saving, setSaving] = useState(false);

    const [error, setError] = useState('');

    const [success, setSuccess] = useState('');

    const [reloadKey, setReloadKey] = useState(0);

    const [wishlistName, setWishlistName] =
        useState('');

    const [itemName, setItemName] =
        useState('');

    const [itemLink, setItemLink] =
        useState('');

    const [itemPrice, setItemPrice] =
        useState('');

    const [purchaseTarget, setPurchaseTarget] =
        useState(null);

    const [showRenameModal, setShowRenameModal] =
        useState(false);

    const [showCreateModal, setShowCreateModal] =
        useState(false);

    const [newWishlistName, setNewWishlistName] =
        useState('');

    const [editingItemId, setEditingItemId] =
        useState(null);

    const [deleteTarget, setDeleteTarget] =
        useState(null);


    // ==========================================
    // RETRIEVE WISHLIST
    // ==========================================

    useEffect(() => {

        const controller = new AbortController();

        let active = true;

        const loadWishlist = async () => {

            setLoading(true);
            setError('');

            try {

                const response =
                    await getWishlistDetails(
                        wishlistId,
                        {
                            signal: controller.signal
                        }
                    );

                if (!active) {
                    return;
                }

                setWishlist(response);
                setWishlistName(response.name);

            }
            catch (err) {

                if (!active) {
                    return;
                }

                if (err.status === 401) {

                    logout();

                    return;

                }

                setError(
                    err.status === 404
                        ? 'Wishlist not found.'
                        : getErrorMessage(err)
                );

                setWishlist(null);

            }
            finally {

                if (active) {
                    setLoading(false);
                }

            }

        };

        loadWishlist();

        return () => {

            active = false;

            controller.abort();

        };

    }, [wishlistId, reloadKey, logout]);


    // ==========================================
    // ERROR HANDLING
    // ==========================================

    const handleError = (err) => {

        if (err.status === 401) {

            logout();

            return;

        }

        if (err.status === 404) {

            setError(
                'The requested wishlist or item no longer exists. Reload the page.'
            );

            return;

        }

        if (err.status === 0) {

            setError(
                'The operation could not be confirmed. Reload the page before trying again.'
            );

            return;

        }

        setError(getErrorMessage(err));

    };


    // ==========================================
    // UPDATE LOCAL WISHLIST STATE
    // ==========================================

    const applyWishlist = (updated) => {

        setWishlist(updated);

        setWishlistName(updated.name);

        onWishlistChange?.({
            name: updated.name,
            itemCount: updated.itemCount
        });

    };


    const refreshWishlist = async () => {

        const updated =
            await getWishlistDetails(wishlistId);

        applyWishlist(updated);

    };

    const handlePurchase = async () => {
    if (
        saving ||
        !purchaseTarget ||
        purchaseTarget.isPurchased
    ) {
        return;
    }

    if (
        purchaseTarget.priceCents == null ||
        purchaseTarget.priceCents <= 0
    ) {
        setError(
            'Assign a valid price before recording a purchase.'
        );
        return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
        await purchaseWishlistItem(
            wishlistId,
            purchaseTarget.wishlistItemId
        );

        setPurchaseTarget(null);

        setSuccess(
            'Purchase recorded successfully. ' +
            'The transaction has been added to your financial history.'
        );

        await refreshWishlist();
    }
    catch (err) {
        setPurchaseTarget(null);
        handleError(err);

        if (err.status === 409 || err.status === 0) {
            try {
                await refreshWishlist();
            }
            catch (refreshError) {
                handleError(refreshError);
            }
        }
    }
    finally {
        setSaving(false);
    }
};


    // ==========================================
    // RENAME WISHLIST
    // ==========================================

    const handleRename = async (event) => {

        event.preventDefault();

        if (saving) {
            return;
        }

        setError('');
        setSuccess('');

        const name = wishlistName.trim();

        if (!name || name.length > 100) {

            setError(
                'Enter a wishlist name between 1 and 100 characters.'
            );

            return;

        }

        setSaving(true);

        try {

            const updated = await updateWishlist(
                wishlistId,
                { name }
            );

            applyWishlist({
                ...wishlist,
                ...updated,
                items: wishlist.items
            });

            setSuccess(
                'Wishlist renamed successfully.'
            );
            setShowRenameModal(false);

        }
        catch (err) {

            handleError(err);

        }
        finally {

            setSaving(false);

        }

    };

    const handleCreateWishlist = async (event) => {
    event.preventDefault();

    if (saving) {
        return;
    }

    setError('');
    setSuccess('');

    const name = newWishlistName.trim();

    if (!name || name.length > 100) {
        setError(
            'Enter a wishlist name between 1 and 100 characters.'
        );

        return;
    }

    setSaving(true);

    try {
        const created = await createWishlist({ name });

        setNewWishlistName('');
        setShowCreateModal(false);

        navigate(
            `/account/wishlist-${created.wishlistId}`
        );
    }
    catch (err) {
        if (err.status === 403) {
            setError(
                'Reach your emergency savings goal ' +
                'before creating another wishlist.'
            );
        }
        else {
            handleError(err);
        }
    }
    finally {
        setSaving(false);
    }
};

    // ==========================================
    // RESET ITEM FORM
    // ==========================================

    const resetItemForm = () => {
        setEditingItemId(null);
        setItemName('');
        setItemLink('');
        setItemPrice('');
    };


    // ==========================================
    // ADD OR UPDATE WISHLIST ITEM
    // ==========================================

    const handleSaveItem = async (event) => {

        event.preventDefault();

        if (saving) {
            return;
        }

        setError('');
        setSuccess('');

        const name = itemName.trim();

        const link = itemLink.trim();

        const priceCents = parseWishlistPrice(itemPrice);

        if (priceCents === null) {
            setError(
            'Enter a valid price greater than $0.00 ' +
            'with no more than two decimal places.'
        );

        return;
}

        if (!name || name.length > 100) {

            setError(
                'Enter an item name between 1 and 100 characters.'
            );

            return;

        }

        if (!isValidLink(link)) {

            setError(
                'Enter a valid HTTP or HTTPS product link.'
            );

            return;

        }

        setSaving(true);

        try {

            if (editingItemId !== null) {

                await updateWishlistItem(
                    wishlistId,
                    editingItemId,
                    { name, link, priceCents }
                );

                setSuccess(
                    'Wishlist item updated successfully.'
                );

            }
            else {

                await addWishlistItem(
                    wishlistId,
                    { name, link, priceCents }
                );

                setSuccess(
                    'Wishlist item added successfully.'
                );

            }

            resetItemForm();

            await refreshWishlist();

        }
        catch (err) {

            handleError(err);

        }
        finally {

            setSaving(false);

        }

    };


    // ==========================================
    // BEGIN ITEM EDITING
    // ==========================================

    const handleEditItem = (item) => {
    if (saving || item.isPurchased) {
        return;
    }

    setError('');
    setSuccess('');

    setEditingItemId(item.wishlistItemId);
    setItemName(item.name);
    setItemLink(item.link);

    setItemPrice(
        item.priceCents == null
            ? ''
            : (item.priceCents / 100).toFixed(2)
    );
};


    // ==========================================
    // DELETE WISHLIST OR ITEM
    // ==========================================

    const handleDelete = async () => {

        if (!deleteTarget || saving) {
            return;
        }

        setError('');
        setSuccess('');

        setSaving(true);

        try {

            if (deleteTarget.type === 'wishlist') {

                await deleteWishlist(wishlistId);

                navigate('/accounts', {
                    replace: true
                });

                return;

            }

            await deleteWishlistItem(
                wishlistId,
                deleteTarget.id
            );

            if (editingItemId === deleteTarget.id) {

                resetItemForm();

            }

            setDeleteTarget(null);

            setSuccess(
                'Wishlist item removed successfully.'
            );

            await refreshWishlist();

        }
        catch (err) {

            setDeleteTarget(null);

            handleError(err);

        }
        finally {

            setSaving(false);

        }

    };

    const statistics = getWishlistStatistics(
        wishlist?.items ?? []
    );

    // ==========================================
    // LOADING AND ERROR STATES
    // ==========================================

    if (loading) {

        return (

            <div className="text-center py-5">

                <Spinner animation="border" />

                <p className="mt-3">
                    Loading wishlist...
                </p>

            </div>

        );

    }

    if (!wishlist) {

        return (

            <Alert variant="danger">

                <p>
                    {error || 'Wishlist unavailable.'}
                </p>

                <Button
                    variant="outline-danger"
                    onClick={() =>
                        setReloadKey(value => value + 1)
                    }
                >
                    Retry
                </Button>

            </Alert>

        );

    }


    return (
        <div className="wishlist-manager">
            {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}
            {success && <Alert variant="success" dismissible onClose={() => setSuccess('')}>{success}</Alert>}
            <div className="wishlist-toolbar">
                <h2 className="mb-0">Wishlist Overview</h2>
                <Dropdown>
                    <Dropdown.Toggle disabled={saving} variant="outline-primary" id="wishlist-management">Manage Wishlist</Dropdown.Toggle>
                    <Dropdown.Menu>
                        <Dropdown.Item onClick={() => { setError(''); setWishlistName(wishlist.name); setShowRenameModal(true); }}>Rename Wishlist</Dropdown.Item>
                        <Dropdown.Item onClick={() => { setError(''); setNewWishlistName(''); setShowCreateModal(true); }}>Add Wishlist</Dropdown.Item>
                        <Dropdown.Divider />
                        <Dropdown.Item className="text-danger" onClick={() => setDeleteTarget({ type: 'wishlist', name: wishlist.name })}>Delete Wishlist</Dropdown.Item>
                    </Dropdown.Menu>
                </Dropdown>
            </div>
            <Row className="g-3 mb-4">
                {[
                    ['Total items', statistics.totalItems],
                    ['Purchased', statistics.purchasedCount],
                    ['Remaining known cost', formatWishlistPrice(statistics.remainingPriceCents)]
                ].map(([label, value]) => (
                    <Col xs={12} sm={4} key={label}>
                        <div className="wishlist-statistic">
                            <div className="wishlist-statistic-label">{label}</div>
                            <div className="wishlist-statistic-value">{value}</div>
                        </div>
                    </Col>
                ))}
            </Row>
            {statistics.unpricedCount > 0 && <Alert variant="info">{statistics.unpricedCount} remaining item(s) have no assigned price and are excluded from the remaining cost.</Alert>}
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <h3 className="mb-0">Wishlist Items</h3>
                <small className="text-muted">Price: Low to High</small>
            </div>
            {wishlist.items.length === 0 && <Alert variant="secondary">This wishlist does not contain any items yet.</Alert>}
            {wishlist.items.map(item => (
                <div key={item.wishlistItemId} className={`wishlist-item${item.isPurchased ? ' wishlist-item-purchased' : ''}`}>
                    <div className="wishlist-item-content">
                        <div className="wishlist-item-information">
                            <div className="wishlist-item-name">{item.name}</div>
                            <div className="wishlist-item-price">{formatWishlistPrice(item.priceCents)}</div>
                            {item.isPurchased ? <Badge bg="success">Purchased</Badge> : <Badge bg="secondary">Not purchased</Badge>}
                            {item.isPurchased && item.purchasedAt && <div className="wishlist-purchase-date">Purchased {new Date(item.purchasedAt).toLocaleString()}</div>}
                        </div>
                        <div className="wishlist-item-actions">
                            {isValidLink(item.link) && <Button as="a" href={item.link} target="_blank" rel="noopener noreferrer" variant="outline-primary" size="sm">View Product</Button>}
                            {!item.isPurchased && <>
                                <Button variant="success" size="sm" disabled={saving || !(item.priceCents > 0)} onClick={() => setPurchaseTarget(item)}>Mark Purchased</Button>
                                <Button variant="outline-secondary" size="sm" disabled={saving} onClick={() => { handleEditItem(item); document.getElementById('wishlist-item-form')?.scrollIntoView({ block: 'center' }); }}>Edit</Button>
                                <Button variant="outline-danger" size="sm" disabled={saving} onClick={() => setDeleteTarget({ type: 'item', id: item.wishlistItemId, name: item.name })}>Remove</Button>
                            </>}
                        </div>
                    </div>
                </div>
            ))}
            <Card id="wishlist-item-form" className="wishlist-form-section mb-4 shadow-sm">
                <Card.Body>
                    <Card.Title as="h3">{editingItemId !== null ? 'Edit Wishlist Item' : 'Add Wishlist Item'}</Card.Title>
                    <Form onSubmit={handleSaveItem}>
                        <fieldset disabled={saving}>
                            <Form.Group controlId="wishlistItemName" className="mb-3">
                                <Form.Label>Item Name</Form.Label>
                                <Form.Control value={itemName} onChange={e => setItemName(e.target.value)} maxLength={100} required />
                            </Form.Group>
                            <Form.Group controlId="wishlistItemLink" className="mb-3">
                                <Form.Label>Product Link</Form.Label>
                                <Form.Control type="url" value={itemLink} onChange={e => setItemLink(e.target.value)} maxLength={2048} required />
                            </Form.Group>
                            <Form.Group controlId="wishlistItemPrice" className="mb-3">
                                <Form.Label>Item Price ($)</Form.Label>
                                <Form.Control type="number" min="0.01" max="1000000000" step="0.01" value={itemPrice} onChange={e => setItemPrice(e.target.value)} required />
                            </Form.Group>
                            <Button type="submit" disabled={saving || !itemName.trim() || !isValidLink(itemLink.trim()) || parseWishlistPrice(itemPrice) === null}>{saving ? 'Saving...' : editingItemId !== null ? 'Save Changes' : 'Add Item'}</Button>
                            {editingItemId !== null && <Button type="button" variant="outline-secondary" className="ms-2" onClick={resetItemForm}>Cancel</Button>}
                        </fieldset>
                    </Form>
                </Card.Body>
            </Card>
            <Modal show={showRenameModal} onHide={() => !saving && setShowRenameModal(false)} backdrop={saving ? 'static' : true} keyboard={!saving} centered>
                <Form onSubmit={handleRename}>
                    <Modal.Header closeButton={!saving}><Modal.Title>Rename Wishlist</Modal.Title></Modal.Header>
                    <Modal.Body>
                        {error && <Alert variant="danger">{error}</Alert>}
                        <Form.Group controlId="renameWishlist"><Form.Label>Wishlist Name</Form.Label><Form.Control value={wishlistName} onChange={e => setWishlistName(e.target.value)} maxLength={100} disabled={saving} required /></Form.Group>
                    </Modal.Body>
                    <Modal.Footer><Button variant="secondary" disabled={saving} onClick={() => setShowRenameModal(false)}>Cancel</Button><Button type="submit" disabled={saving || !wishlistName.trim() || wishlistName.trim() === wishlist.name}>Save Name</Button></Modal.Footer>
                </Form>
            </Modal>
            <Modal show={showCreateModal} onHide={() => !saving && setShowCreateModal(false)} backdrop={saving ? 'static' : true} keyboard={!saving} centered>
                <Form onSubmit={handleCreateWishlist}>
                    <Modal.Header closeButton={!saving}><Modal.Title>Add Wishlist</Modal.Title></Modal.Header>
                    <Modal.Body>
                        {error && <Alert variant="danger">{error}</Alert>}
                        <Form.Group controlId="newWishlistName"><Form.Label>Wishlist Name</Form.Label><Form.Control value={newWishlistName} onChange={e => setNewWishlistName(e.target.value)} maxLength={100} disabled={saving} required /></Form.Group>
                    </Modal.Body>
                    <Modal.Footer><Button variant="secondary" disabled={saving} onClick={() => setShowCreateModal(false)}>Cancel</Button><Button type="submit" disabled={saving || !newWishlistName.trim()}>Create Wishlist</Button></Modal.Footer>
                </Form>
            </Modal>
            <Modal show={purchaseTarget !== null} onHide={() => !saving && setPurchaseTarget(null)} backdrop={saving ? 'static' : true} keyboard={!saving} centered>
                <Modal.Header closeButton={!saving}><Modal.Title>Confirm Purchase</Modal.Title></Modal.Header>
                <Modal.Body><p>Record the purchase of <strong>{purchaseTarget?.name}</strong> for <strong>{formatWishlistPrice(purchaseTarget?.priceCents)}</strong>?</p><p>This records an existing purchase in your financial history. It does not place an order or transfer money.</p><p className="mb-0">The purchased item and its transaction cannot be edited independently.</p></Modal.Body>
                <Modal.Footer><Button variant="secondary" disabled={saving} onClick={() => setPurchaseTarget(null)}>Cancel</Button><Button variant="success" disabled={saving} onClick={handlePurchase}>{saving ? 'Recording...' : 'Confirm Purchase'}</Button></Modal.Footer>
            </Modal>
            <Modal show={deleteTarget !== null} onHide={() => !saving && setDeleteTarget(null)} backdrop={saving ? 'static' : true} keyboard={!saving} centered>
                <Modal.Header closeButton={!saving}><Modal.Title>Confirm Deletion</Modal.Title></Modal.Header>
                <Modal.Body><p>Delete "{deleteTarget?.name}"?</p>{deleteTarget?.type === 'wishlist' && <p>All associated items will be removed. Recorded purchase transactions will remain in your financial history.</p>}<p className="mb-0">This action cannot be undone.</p></Modal.Body>
                <Modal.Footer><Button variant="secondary" disabled={saving} onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" disabled={saving} onClick={handleDelete}>{saving ? 'Deleting...' : 'Delete'}</Button></Modal.Footer>
            </Modal>
        </div>
    );
}
