(function () {
    'use strict';

    // --- Data Layer (LocalStorage) ---
    function loadData(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (_) {
            return fallback;
        }
    }

    function saveData(key, data) {
        localStorage.setItem(key, JSON.stringify(data));
    }

    var trucks = loadData('truckSales_trucks', []);
    var sales = loadData('truckSales_sales', []);
    var nextTruckId = loadData('truckSales_nextId', 1);

    function persistAll() {
        saveData('truckSales_trucks', trucks);
        saveData('truckSales_sales', sales);
        saveData('truckSales_nextId', nextTruckId);
    }

    // --- Toast Notification ---
    function showToast(message) {
        var existing = document.querySelector('.toast');
        if (existing) existing.remove();

        var toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        document.body.appendChild(toast);

        requestAnimationFrame(function () {
            toast.classList.add('show');
        });

        setTimeout(function () {
            toast.classList.remove('show');
            setTimeout(function () { toast.remove(); }, 300);
        }, 2500);
    }

    // --- Navigation ---
    var navLinks = document.querySelectorAll('.nav-link');
    var pages = document.querySelectorAll('.page');

    function navigateTo(pageName) {
        pages.forEach(function (p) { p.classList.remove('active'); });
        navLinks.forEach(function (l) { l.classList.remove('active'); });

        var target = document.getElementById('page-' + pageName);
        if (target) target.classList.add('active');

        var link = document.querySelector('[data-page="' + pageName + '"]');
        if (link) link.classList.add('active');

        if (pageName === 'dashboard') refreshDashboard();
        if (pageName === 'inventory') refreshInventory();
        if (pageName === 'sales') refreshSalesPage();
    }

    navLinks.forEach(function (link) {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            navigateTo(this.getAttribute('data-page'));
        });
    });

    // --- Format Helpers ---
    function formatCurrency(amount) {
        return '$' + Number(amount).toLocaleString('en-US', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        });
    }

    function formatDate(dateStr) {
        var d = new Date(dateStr + 'T00:00:00');
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }

    function truckLabel(truck) {
        return truck.year + ' ' + truck.make + ' ' + truck.model;
    }

    // --- Dashboard ---
    function refreshDashboard() {
        var available = trucks.filter(function (t) { return t.status === 'available'; });
        var sold = trucks.filter(function (t) { return t.status === 'sold'; });
        var revenue = sales.reduce(function (sum, s) { return sum + Number(s.price); }, 0);

        document.getElementById('stat-total-trucks').textContent = trucks.length;
        document.getElementById('stat-available').textContent = available.length;
        document.getElementById('stat-sold').textContent = sold.length;
        document.getElementById('stat-revenue').textContent = formatCurrency(revenue);

        var recentBody = document.getElementById('recent-sales-body');
        var noRecent = document.getElementById('no-recent-sales');
        var recentSales = sales.slice().sort(function (a, b) {
            return new Date(b.date) - new Date(a.date);
        }).slice(0, 5);

        if (recentSales.length === 0) {
            recentBody.innerHTML = '';
            noRecent.style.display = '';
            recentBody.closest('table').style.display = 'none';
        } else {
            noRecent.style.display = 'none';
            recentBody.closest('table').style.display = '';
            recentBody.innerHTML = recentSales.map(function (s) {
                var truck = trucks.find(function (t) { return t.id === s.truckId; });
                var label = truck ? truckLabel(truck) : 'Unknown';
                return '<tr>' +
                    '<td>' + formatDate(s.date) + '</td>' +
                    '<td>' + escapeHtml(label) + '</td>' +
                    '<td>' + escapeHtml(s.buyer) + '</td>' +
                    '<td>' + formatCurrency(s.price) + '</td>' +
                    '</tr>';
            }).join('');
        }
    }

    // --- Inventory ---
    function refreshInventory() {
        var grid = document.getElementById('truck-grid');
        var noTrucks = document.getElementById('no-trucks');
        var searchTerm = document.getElementById('search-inventory').value.toLowerCase();
        var filterStatus = document.getElementById('filter-status').value;

        var filtered = trucks.filter(function (t) {
            var matchesSearch = truckLabel(t).toLowerCase().indexOf(searchTerm) !== -1;
            var matchesStatus = filterStatus === 'all' || t.status === filterStatus;
            return matchesSearch && matchesStatus;
        });

        if (filtered.length === 0) {
            grid.innerHTML = '';
            noTrucks.style.display = '';
            noTrucks.textContent = trucks.length === 0
                ? 'No trucks in inventory. Add one to get started!'
                : 'No trucks match your search.';
        } else {
            noTrucks.style.display = 'none';
            grid.innerHTML = filtered.map(function (t) {
                var badgeClass = t.status === 'available' ? 'badge-available' : 'badge-sold';
                var desc = t.description
                    ? '<p class="truck-card-description">' + escapeHtml(t.description) + '</p>'
                    : '';
                var actions = t.status === 'available'
                    ? '<button class="btn btn-sm btn-primary" onclick="app.sellTruck(' + t.id + ')">Sell</button>' +
                      '<button class="btn btn-sm btn-danger" onclick="app.deleteTruck(' + t.id + ')">Delete</button>'
                    : '';

                return '<div class="truck-card">' +
                    '<div class="truck-card-header">' +
                        '<h4><span class="year">' + t.year + '</span> ' + escapeHtml(t.make) + ' ' + escapeHtml(t.model) + '</h4>' +
                        '<span class="badge ' + badgeClass + '">' + t.status + '</span>' +
                    '</div>' +
                    '<div class="truck-card-body">' +
                        '<dl class="truck-details">' +
                            '<dt>Mileage</dt><dd>' + Number(t.mileage).toLocaleString() + ' mi</dd>' +
                            '<dt>Price</dt><dd>' + formatCurrency(t.price) + '</dd>' +
                            '<dt>Condition</dt><dd>' + escapeHtml(t.condition) + '</dd>' +
                        '</dl>' +
                        desc +
                    '</div>' +
                    (actions ? '<div class="truck-card-actions">' + actions + '</div>' : '') +
                    '</div>';
            }).join('');
        }
    }

    document.getElementById('search-inventory').addEventListener('input', refreshInventory);
    document.getElementById('filter-status').addEventListener('change', refreshInventory);

    // --- Add Truck ---
    document.getElementById('add-truck-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var truck = {
            id: nextTruckId++,
            make: document.getElementById('truck-make').value.trim(),
            model: document.getElementById('truck-model').value.trim(),
            year: Number(document.getElementById('truck-year').value),
            mileage: Number(document.getElementById('truck-mileage').value),
            price: Number(document.getElementById('truck-price').value),
            condition: document.getElementById('truck-condition').value,
            description: document.getElementById('truck-description').value.trim(),
            status: 'available'
        };

        trucks.push(truck);
        persistAll();
        this.reset();
        showToast('Truck added to inventory!');
        navigateTo('inventory');
    });

    // --- Sell Truck (quick action from inventory) ---
    function sellTruckPrompt(truckId) {
        navigateTo('sales');
        var select = document.getElementById('sale-truck');
        select.value = String(truckId);
        var truck = trucks.find(function (t) { return t.id === truckId; });
        if (truck) {
            document.getElementById('sale-price').value = truck.price;
        }
        document.getElementById('sale-date').valueAsDate = new Date();
    }

    // --- Sales Page ---
    function refreshSalesPage() {
        // Populate the available trucks dropdown
        var select = document.getElementById('sale-truck');
        var currentVal = select.value;
        var available = trucks.filter(function (t) { return t.status === 'available'; });

        select.innerHTML = '<option value="">Choose an available truck...</option>' +
            available.map(function (t) {
                return '<option value="' + t.id + '">' + escapeHtml(truckLabel(t)) + ' - ' + formatCurrency(t.price) + '</option>';
            }).join('');

        if (currentVal) select.value = currentVal;

        // Set default date
        if (!document.getElementById('sale-date').value) {
            document.getElementById('sale-date').valueAsDate = new Date();
        }

        // Sales history table
        var histBody = document.getElementById('sales-history-body');
        var noHistory = document.getElementById('no-sales-history');
        var sorted = sales.slice().sort(function (a, b) {
            return new Date(b.date) - new Date(a.date);
        });

        if (sorted.length === 0) {
            histBody.innerHTML = '';
            noHistory.style.display = '';
            histBody.closest('table').style.display = 'none';
        } else {
            noHistory.style.display = 'none';
            histBody.closest('table').style.display = '';
            histBody.innerHTML = sorted.map(function (s) {
                var truck = trucks.find(function (t) { return t.id === s.truckId; });
                var label = truck ? truckLabel(truck) : 'Unknown';
                return '<tr>' +
                    '<td>' + formatDate(s.date) + '</td>' +
                    '<td>' + escapeHtml(label) + '</td>' +
                    '<td>' + escapeHtml(s.buyer) + '</td>' +
                    '<td>' + formatCurrency(s.price) + '</td>' +
                    '</tr>';
            }).join('');
        }
    }

    // Auto-fill sale price when truck is selected
    document.getElementById('sale-truck').addEventListener('change', function () {
        var truckId = Number(this.value);
        var truck = trucks.find(function (t) { return t.id === truckId; });
        if (truck) {
            document.getElementById('sale-price').value = truck.price;
        }
    });

    document.getElementById('record-sale-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var truckId = Number(document.getElementById('sale-truck').value);
        var buyer = document.getElementById('sale-buyer').value.trim();
        var price = Number(document.getElementById('sale-price').value);
        var date = document.getElementById('sale-date').value;

        if (!truckId) {
            showToast('Please select a truck.');
            return;
        }

        var truck = trucks.find(function (t) { return t.id === truckId; });
        if (!truck || truck.status !== 'available') {
            showToast('This truck is no longer available.');
            return;
        }

        truck.status = 'sold';
        sales.push({
            truckId: truckId,
            buyer: buyer,
            price: price,
            date: date
        });

        persistAll();
        this.reset();
        showToast('Sale recorded for ' + truckLabel(truck) + '!');
        refreshSalesPage();
    });

    // --- Delete Truck ---
    var truckToDelete = null;
    var modalOverlay = document.getElementById('modal-overlay');

    function deleteTruckPrompt(truckId) {
        truckToDelete = truckId;
        modalOverlay.classList.add('active');
    }

    document.getElementById('modal-cancel').addEventListener('click', function () {
        truckToDelete = null;
        modalOverlay.classList.remove('active');
    });

    document.getElementById('modal-confirm').addEventListener('click', function () {
        if (truckToDelete !== null) {
            trucks = trucks.filter(function (t) { return t.id !== truckToDelete; });
            // Also remove any sales referencing this truck
            sales = sales.filter(function (s) { return s.truckId !== truckToDelete; });
            persistAll();
            showToast('Truck removed from inventory.');
            truckToDelete = null;
            modalOverlay.classList.remove('active');
            refreshInventory();
        }
    });

    modalOverlay.addEventListener('click', function (e) {
        if (e.target === modalOverlay) {
            truckToDelete = null;
            modalOverlay.classList.remove('active');
        }
    });

    // --- HTML Escaping ---
    function escapeHtml(str) {
        var div = document.createElement('div');
        div.appendChild(document.createTextNode(str));
        return div.innerHTML;
    }

    // --- Expose global actions for onclick handlers ---
    window.app = {
        sellTruck: sellTruckPrompt,
        deleteTruck: deleteTruckPrompt
    };

    // --- Initial Render ---
    refreshDashboard();
})();
