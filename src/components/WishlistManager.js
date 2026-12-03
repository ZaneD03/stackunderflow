
import React, {
    useEffect,
    useState
} from 'react';

import {
    Alert,
    Button,
    Card,
    Col,
    Form,
    Modal,
    Row,
    Spinner
} from 'react-bootstrap';

import { useNavigate } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';

import {
    getWishlistDetails,
    updateWishlist,
    deleteWishlist,
    addWishlistItem,
    updateWishlistItem,
    deleteWishlistItem
} from '../api/wishlists';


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
                'The requested wishlist or item no longer exists. Refresh the wishlist.'
            );

            return;

        }

        if (err.status === 0) {

            setError(
                'The operation could not be confirmed. Refresh the wishlist before trying again.'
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

        }
        catch (err) {

            handleError(err);

        }
        finally {

            setSaving(false);

        }

    };


    // ==========================================
    // RESET ITEM FORM
    // ==========================================

    const resetItemForm = () => {

        setItemName('');
        setItemLink('');
        setEditingItemId(null);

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
                    { name, link }
                );

                setSuccess(
                    'Wishlist item updated successfully.'
                );

            }
            else {

                await addWishlistItem(
                    wishlistId,
                    { name, link }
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

        setError('');
        setSuccess('');

        setEditingItemId(item.wishlistItemId);

        setItemName(item.name);

        setItemLink(item.link);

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


    // ==========================================
    // MAIN WISHLIST INTERFACE
    // ==========================================

    return (

        <>

            {error && (

                <Alert
                    variant="danger"
                    dismissible
                    onClose={() => setError('')}
                >
                    {error}
                </Alert>

            )}

            {success && (

                <Alert
                    variant="success"
                    dismissible
                    onClose={() => setSuccess('')}
                >
                    {success}
                </Alert>

            )}


            {/* Wishlist overview */}

            <Card className="mb-4 shadow-sm">

                <Card.Body>

                    <Card.Title as="h2">
                        {wishlist.name}
                    </Card.Title>

                    <p>Account Type: Wishlist</p>

                    <p>
                        Total Items: {wishlist.itemCount}
                    </p>

                    <Button
                        variant="outline-secondary"
                        disabled={saving}
                        onClick={() => {

                            resetItemForm();

                            setSuccess('');

                            setReloadKey(
                                value => value + 1
                            );

                        }}
                    >
                        Refresh Wishlist
                    </Button>

                </Card.Body>

            </Card>


            {/* Rename wishlist */}

            <Card className="mb-4 shadow-sm">

                <Card.Body>

                    <Card.Title as="h3">
                        Rename Wishlist
                    </Card.Title>

                    <Form onSubmit={handleRename}>

                        <Form.Group
                            controlId="renameWishlist"
                            className="mb-3"
                        >

                            <Form.Label>
                                Wishlist Name
                            </Form.Label>

                            <Form.Control
                                type="text"
                                value={wishlistName}
                                onChange={event =>
                                    setWishlistName(
                                        event.target.value
                                    )
                                }
                                maxLength={100}
                                disabled={saving}
                                required
                            />

                        </Form.Group>

                        <Button
                            type="submit"
                            disabled={
                                saving ||
                                !wishlistName.trim() ||
                                wishlistName.trim() ===
                                    wishlist.name
                            }
                        >
                            Save Name
                        </Button>

                    </Form>

                </Card.Body>

            </Card>


            {/* Add or edit item */}

            <Card className="mb-4 shadow-sm">

                <Card.Body>

                    <Card.Title as="h3">

                        {editingItemId !== null
                            ? 'Edit Wishlist Item'
                            : 'Add Wishlist Item'}

                    </Card.Title>

                    <Form onSubmit={handleSaveItem}>

                        <fieldset disabled={saving}>

                            <Form.Group
                                controlId="wishlistItemName"
                                className="mb-3"
                            >

                                <Form.Label>
                                    Item Name
                                </Form.Label>

                                <Form.Control
                                    type="text"
                                    value={itemName}
                                    onChange={event =>
                                        setItemName(
                                            event.target.value
                                        )
                                    }
                                    placeholder="e.g. Socket Set"
                                    maxLength={100}
                                    required
                                />

                            </Form.Group>

                            <Form.Group
                                controlId="wishlistItemLink"
                                className="mb-3"
                            >

                                <Form.Label>
                                    Product Link
                                </Form.Label>

                                <Form.Control
                                    type="url"
                                    value={itemLink}
                                    onChange={event =>
                                        setItemLink(
                                            event.target.value
                                        )
                                    }
                                    placeholder="https://example.com/product"
                                    maxLength={2048}
                                    required
                                />

                                <Form.Text>
                                    Enter a complete HTTP
                                    or HTTPS URL.
                                </Form.Text>

                            </Form.Group>

                            <Button
                                type="submit"
                                disabled={
                                    saving ||
                                    !itemName.trim() ||
                                    !itemLink.trim()
                                }
                            >

                                {saving
                                    ? 'Saving...'
                                    : editingItemId !== null
                                        ? 'Save Changes'
                                        : 'Add Item'}

                            </Button>

                            {editingItemId !== null && (

                                <Button
                                    type="button"
                                    variant="outline-secondary"
                                    className="ms-2"
                                    onClick={resetItemForm}
                                >
                                    Cancel
                                </Button>

                            )}

                        </fieldset>

                    </Form>

                </Card.Body>

            </Card>


            {/* Wishlist items */}

            <h3 className="mb-3">
                Wishlist Items
            </h3>

            {wishlist.items.length === 0 ? (

                <Alert variant="secondary">

                    This wishlist does not contain
                    any items yet.

                </Alert>

            ) : (

                <Row className="g-3 mb-4">

                    {wishlist.items.map(item => (

                        <Col
                            key={item.wishlistItemId}
                            md={6}
                            lg={4}
                        >

                            <Card className="h-100 shadow-sm">

                                <Card.Body>

                                    <Card.Title
                                        className="text-break"
                                    >
                                        {item.name}
                                    </Card.Title>

                                    <Card.Text
                                        className="text-break"
                                    >
                                        {item.link}
                                    </Card.Text>

                                    <div className="d-flex flex-wrap gap-2">

                                        {isValidLink(item.link) && (

                                            <Button
                                                as="a"
                                                href={item.link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                variant="outline-primary"
                                                size="sm"
                                            >
                                                View Product
                                            </Button>

                                        )}

                                        <Button
                                            variant="outline-secondary"
                                            size="sm"
                                            disabled={saving}
                                            onClick={() =>
                                                handleEditItem(item)
                                            }
                                        >
                                            Edit
                                        </Button>

                                        <Button
                                            variant="outline-danger"
                                            size="sm"
                                            disabled={saving}
                                            onClick={() =>
                                                setDeleteTarget({
                                                    type: 'item',
                                                    id: item.wishlistItemId,
                                                    name: item.name
                                                })
                                            }
                                        >
                                            Remove
                                        </Button>

                                    </div>

                                </Card.Body>

                            </Card>

                        </Col>

                    ))}

                </Row>

            )}


            {/* Delete wishlist */}

            <Card className="mb-4 border-danger">

                <Card.Body>

                    <Card.Title as="h3">
                        Delete Wishlist
                    </Card.Title>

                    <Card.Text>

                        Deleting this wishlist will
                        permanently remove the wishlist
                        and all associated items.

                    </Card.Text>

                    <Button
                        variant="danger"
                        disabled={saving}
                        onClick={() =>
                            setDeleteTarget({
                                type: 'wishlist',
                                name: wishlist.name
                            })
                        }
                    >
                        Delete Wishlist
                    </Button>

                </Card.Body>

            </Card>


            {/* Delete confirmation modal */}

            <Modal
                show={deleteTarget !== null}
                onHide={() => {

                    if (!saving) {
                        setDeleteTarget(null);
                    }

                }}
                backdrop={saving ? 'static' : true}
                keyboard={!saving}
                centered
            >

                <Modal.Header closeButton={!saving}>

                    <Modal.Title>
                        Confirm Deletion
                    </Modal.Title>

                </Modal.Header>

                <Modal.Body>

                    <p>
                        Are you sure you want to delete
                        "{deleteTarget?.name}"?
                    </p>

                    {deleteTarget?.type === 'wishlist' && (

                        <p>

                            All items associated with
                            this wishlist will also
                            be deleted.

                        </p>

                    )}

                    <p className="mb-0">
                        This action cannot be undone.
                    </p>

                </Modal.Body>

                <Modal.Footer>

                    <Button
                        variant="secondary"
                        disabled={saving}
                        onClick={() =>
                            setDeleteTarget(null)
                        }
                    >
                        Cancel
                    </Button>

                    <Button
                        variant="danger"
                        disabled={saving}
                        onClick={handleDelete}
                    >
                        {saving ? 'Deleting...' : 'Delete'}
                    </Button>

                </Modal.Footer>

            </Modal>

        </>

    );

}
