// Global logic for Medicine Serial Numbers and Patient Calculations
window.calculateExpiry = function (dateStr) {
    if (!dateStr) return;
    const date = new Date(dateStr);
    date.setDate(date.getDate() + 56); // 8 weeks auto increment
    document.getElementById('med-expiry').value = date.toISOString().split('T')[0];
};

window.saveSerialNumber = function (event, module) {
    event.preventDefault();
    const sn = document.getElementById('med-serial').value;
    const size = document.getElementById('med-size').value;
    const serials = JSON.parse(localStorage.getItem('serialNumbers') || '[]');

    if (!serials.find(s => s.id === sn)) {
        serials.push({ id: sn, size: parseFloat(size) });
        localStorage.setItem('serialNumbers', JSON.stringify(serials));
        alert('Serial Number Registered Successfully!');
    } else {
        alert('This Serial Number is already registered.');
    }
    returnToDashboard(module);
};

window.updateRemainingDoses = function () {
    const serials = JSON.parse(localStorage.getItem('serialNumbers') || '[]');
    let serialUsage = {};
    serials.forEach(s => { serialUsage[s.id] = parseFloat(s.size); });

    // Deduct past global usage from other patients.
    const reports = JSON.parse(localStorage.getItem('patientReports') || '[]');
    const currentCnic = document.getElementById('pat-cnic') ? document.getElementById('pat-cnic').value : null;

    reports.forEach(r => {
        // Do not deduct the currently opened patient's saved history here,
        // because we will deduct it dynamically from the live form inputs below.
        if (currentCnic && r.cnic === currentCnic) return;

        if (serialUsage[r.serial] !== undefined) {
            serialUsage[r.serial] -= r.dose;
        }
    });

    for (let i = 1; i <= 50; i++) {
        const doseSelect = document.getElementById(`week-${i}-dose`);
        const snSelect = document.getElementById(`week-${i}-sn`);
        const remainingDisplay = document.getElementById(`week-${i}-remaining`);

        if (doseSelect && snSelect && remainingDisplay) {
            const sn = snSelect.value;
            let doseVal = doseSelect.value;

            if (doseVal === 'skip' || !doseVal || !sn) {
                remainingDisplay.textContent = '';
                continue;
            }
            doseVal = parseFloat(doseVal);

            if (serialUsage[sn] !== undefined) {
                serialUsage[sn] -= doseVal;
                remainingDisplay.textContent = `Remaining: ${serialUsage[sn].toFixed(2)} mg`;
                if (serialUsage[sn] < 0) {
                    remainingDisplay.style.color = '#e74c3c'; // Warning if overdrawn
                } else {
                    remainingDisplay.style.color = 'var(--primary-color)';
                }
            }
        }
    }
};

window.savePatientRecord = function (event, module) {
    event.preventDefault();
    const currentUser = document.querySelector('.username-display').textContent;
    const nameFirst = document.getElementById('pat-first-name').value;
    const nameLast = document.getElementById('pat-last-name').value;
    const cnic = document.getElementById('pat-cnic').value;
    const contact = document.querySelector('input[type="tel"]').value; // from Contact Number field
    const age = document.querySelectorAll('.form-grid-3 input[type="number"]')[0].value; // First number input in that grid is age
    const formDate = document.querySelector('.form-grid input[type="date"]').value;
    const fullName = `${nameFirst} ${nameLast}`;

    // 1. Save Master Patient Record
    const patients = JSON.parse(localStorage.getItem('patientsData') || '[]');
    const existingPatientIndex = patients.findIndex(p => p.cnic === cnic);

    // Check if updating an existing record via EDIT mode
    const formEl = document.getElementById('patient-form');
    let editRecordId = formEl ? formEl.getAttribute('data-edit-id') : null;

    const docRemarks = document.getElementById('doc-remarks') ? document.getElementById('doc-remarks').value : '';
    const caseAppYes = document.getElementById('case-app-yes');
    const caseAppNo = document.getElementById('case-app-no');
    let caseApproved = '';
    if (caseAppYes && caseAppYes.checked) caseApproved = 'yes';
    if (caseAppNo && caseAppNo.checked) caseApproved = 'no';

    const patientRecord = {
        id: editRecordId ? editRecordId : ('PAT-' + Math.floor(Math.random() * 10000)),
        creator: currentUser,
        branch: `${currentUser} Branch`,
        firstName: nameFirst,
        lastName: nameLast,
        fullName: fullName,
        cnic: cnic,
        contact: contact || 'N/A',
        age: age || 'N/A',
        docRemarks: docRemarks,
        caseApproved: caseApproved,
        entryDate: formDate || new Date().toISOString().split('T')[0]
    };

    if (editRecordId) {
        // Update existing record by ID
        const idx = patients.findIndex(p => p.id === editRecordId);
        if (idx >= 0) {
            patients[idx] = Object.assign(patients[idx], patientRecord);
        } else {
            patients.push(patientRecord);
        }
    } else if (existingPatientIndex >= 0) {
        // Fallback update by CNIC if record ID wasn't set but user re-entered
        patients[existingPatientIndex] = Object.assign(patients[existingPatientIndex], patientRecord);
    } else {
        patients.push(patientRecord);
    }
    localStorage.setItem('patientsData', JSON.stringify(patients));

    // 2. Extract weekly rows for Serial Reports module
    const reports = JSON.parse(localStorage.getItem('patientReports') || '[]');

    for (let i = 1; i <= 50; i++) {
        const doseDateEl = document.getElementById(`week-${i}-date`);
        const doseSelect = document.getElementById(`week-${i}-dose`);
        const snSelect = document.getElementById(`week-${i}-sn`);

        if (doseDateEl && doseSelect && snSelect) {
            const date = doseDateEl.value;
            const sn = snSelect.value;
            const dose = doseSelect.value;
            const existingIndex = reports.findIndex(r => r.cnic === cnic && r.week === i);

            if (date && sn && dose && dose !== 'skip') {
                if (existingIndex >= 0) {
                    reports[existingIndex].date = date;
                    reports[existingIndex].serial = sn;
                    reports[existingIndex].dose = parseFloat(dose);
                } else {
                    reports.push({
                        name: fullName,
                        date: date,
                        cnic: cnic,
                        week: i,
                        serial: sn,
                        dose: parseFloat(dose)
                    });
                }
            } else if (!dose || dose === 'skip' || !sn) {
                if (existingIndex >= 0) {
                    reports.splice(existingIndex, 1);
                }
            }
        }
    }

    localStorage.setItem('patientReports', JSON.stringify(reports));
    alert('Patient File & Weekly Logs Saved Successfully!');
    returnToDashboard(module);
};

window.saveAppointmentRecord = function (event, module) {
    event.preventDefault();
    const currentUser = document.querySelector('.username-display').textContent;
    const nameFirst = document.getElementById('first-name').value;
    const nameLast = document.getElementById('last-name').value;
    const date = document.getElementById('appt-date').value;
    const time = document.getElementById('appt-time').value;

    const appointments = JSON.parse(localStorage.getItem('appointmentsData') || '[]');

    // Check if updating an existing record
    const formEl = document.getElementById('appointment-form');
    let recordId = formEl.getAttribute('data-edit-id');

    if (recordId) {
        // Update existing
        const index = appointments.findIndex(a => a.id === recordId);
        if (index > -1) {
            appointments[index] = {
                ...appointments[index],
                name: `${nameFirst} ${nameLast}`,
                date: date,
                time: time
            };
            localStorage.setItem('appointmentsData', JSON.stringify(appointments));
            alert('Appointment Updated Successfully!');
        }
    } else {
        // Create new
        appointments.push({
            id: 'APT-' + Math.floor(Math.random() * 10000),
            creator: currentUser,
            name: `${nameFirst} ${nameLast}`,
            date: date,
            time: time,
            slip: 'Attached',
            entryDate: new Date().toISOString().split('T')[0]
        });
        localStorage.setItem('appointmentsData', JSON.stringify(appointments));
        alert('Appointment Saved Successfully!');

        // Email Notification for New Appointment
        const subject = encodeURIComponent(`New Appointment Created: ${nameFirst} ${nameLast}`);
        const body = encodeURIComponent(`A new appointment has been created by ${currentUser}.\n\nDetails:\nName: ${nameFirst} ${nameLast}\nDate: ${date}\nTime: ${time}\n\nPlease check the portal for more details.`);
        window.location.href = `mailto:muzammil.saleem@depilexgroup.com?subject=${subject}&body=${body}`;
    }
    returnToDashboard(module);
};

window.saveOrderRecord = function (event, module) {
    event.preventDefault();
    const currentUser = document.querySelector('.username-display').textContent;
    const orderDate = document.getElementById('order-date').value;
    const qty = document.getElementById('order-qty').value;
    const reqFirst = document.getElementById('req-first-name').value;
    const reqLast = document.getElementById('req-last-name').value;
    const remarks = document.getElementById('order-remarks').value;

    const orders = JSON.parse(localStorage.getItem('ordersData') || '[]');

    // Check if updating an existing record
    const formEl = document.getElementById('order-form');
    let recordId = formEl.getAttribute('data-edit-id');

    if (recordId) {
        // Update existing
        const index = orders.findIndex(o => o.id === recordId);
        if (index > -1) {
            orders[index] = {
                ...orders[index],
                orderDate: orderDate,
                qty: qty,
                reqBy: `${reqFirst} ${reqLast}`,
                remarks: remarks || 'None'
            };
            localStorage.setItem('ordersData', JSON.stringify(orders));
            alert('Requisition Updated Successfully!');
        }
    } else {
        // Create new
        orders.push({
            id: 'ORD-' + Math.floor(Math.random() * 10000),
            creator: currentUser,
            branch: `${currentUser} Branch`,
            orderDate: orderDate,
            qty: qty,
            reqBy: `${reqFirst} ${reqLast}`,
            remarks: remarks || 'None',
            entryDate: new Date().toISOString().split('T')[0]
        });
        localStorage.setItem('ordersData', JSON.stringify(orders));
        alert('Requisition Confirmed & Saved!');

        // Email Notification for New Order Requisition
        const subject = encodeURIComponent(`New Order Requisition Created by ${currentUser}`);
        const body = encodeURIComponent(`A new order requisition has been placed.\n\nDetails:\nBranch: ${currentUser} Branch\nOrder Date: ${orderDate}\nQuantity: ${qty}\nRequested By: ${reqFirst} ${reqLast}\nRemarks: ${remarks || 'None'}`);
        window.location.href = `mailto:muzammil.saleem@depilexgroup.com?subject=${subject}&body=${body}`;
    }
    returnToDashboard(module);
};

window.saveUserRecord = function (event) {
    event.preventDefault();
    const uname = document.getElementById('new-username').value;
    const pass = document.getElementById('new-password').value;
    const role = document.getElementById('new-role').value;
    const branch = document.getElementById('new-branch').value;

    const permissions = role === 'Doctor' ? {
        appointment: true,
        'edit-update': true,
        order: false,
        patient: true,
        medicine: false,
        reports: false
    } : {
        appointment: document.getElementById('perm-appt').checked,
        'edit-update': document.getElementById('perm-edit').checked,
        order: document.getElementById('perm-order').checked,
        patient: document.getElementById('perm-patient').checked,
        medicine: document.getElementById('perm-medicine').checked,
        reports: document.getElementById('perm-reports').checked
    };

    const users = JSON.parse(localStorage.getItem('usersData') || '[]');
    if (users.find(u => u.username === uname)) {
        alert('A user with this username already exists!');
        return;
    }

    users.push({
        username: uname,
        password: pass,
        role: role,
        branch: role === 'Doctor' ? 'All Branches' : branch,
        permissions: permissions
    });

    localStorage.setItem('usersData', JSON.stringify(users));
    alert('New User Created successfully!');
    returnToDashboard('user-management');
};

window.changeUserPassword = function (username) {
    const newPassword = prompt(`Enter new password for user '${username}':`);
    if (newPassword === null || newPassword.trim() === '') {
        return; // User cancelled or entered empty password
    }

    let users = JSON.parse(localStorage.getItem('usersData') || '[]');
    const userIndex = users.findIndex(u => u.username === username);

    if (userIndex > -1) {
        users[userIndex].password = newPassword.trim();
        localStorage.setItem('usersData', JSON.stringify(users));
        alert(`Password for '${username}' updated successfully!`);

        // If the user is changing their own password, update the active session
        const activeUserStr = sessionStorage.getItem('activeUser');
        if (activeUserStr) {
            const activeUser = JSON.parse(activeUserStr);
            if (activeUser.username === username) {
                activeUser.password = users[userIndex].password;
                sessionStorage.setItem('activeUser', JSON.stringify(activeUser));
            }
        }
    } else {
        alert('User not found!');
    }
};

// --- DATA TABLE ACTION LOGIC ---

window.deleteRecord = function (id, type) {
    if (!confirm('Are you sure you want to delete this record? This cannot be undone.')) return;

    let dbName = '';
    if (type === 'order') dbName = 'ordersData';
    if (type === 'appointment') dbName = 'appointmentsData';
    if (type === 'patient') dbName = 'patientsData';

    if (dbName) {
        let records = JSON.parse(localStorage.getItem(dbName) || '[]');
        records = records.filter(r => r.id !== id);
        localStorage.setItem(dbName, JSON.stringify(records));

        // Refresh table view
        renderDataTable(type);
    }
};

window.editRecord = function (id, type) {
    let dbName = '';
    if (type === 'order') dbName = 'ordersData';
    if (type === 'appointment') dbName = 'appointmentsData';
    if (type === 'patient') dbName = 'patientsData';

    if (type === 'order') {
        const records = JSON.parse(localStorage.getItem(dbName) || '[]');
        const record = records.find(r => r.id === id);
        if (record) {
            // Re-use navigateTo to open the clean form
            navigateTo('order');

            // Wait for DOM generation then populate fields
            setTimeout(() => {
                const reqParts = record.reqBy.split(' ');
                document.getElementById('order-date').value = record.orderDate;
                document.getElementById('order-qty').value = record.qty;
                document.getElementById('req-first-name').value = reqParts[0] || '';
                document.getElementById('req-last-name').value = reqParts[1] || '';
                document.getElementById('order-remarks').value = record.remarks === 'None' ? '' : record.remarks;

                // Mark form as in "Edit Mode"
                const formEl = document.getElementById('order-form');
                formEl.setAttribute('data-edit-id', id);

                // Change UI cues to match "Edit" context
                document.querySelector('#mockview-order h3').innerHTML = `Edit Order Form <span style="color:#e74c3c; font-size:1rem;">(ID: ${id})</span>`;
                const submitBtn = document.querySelector('#order-form button[type="submit"]');
                submitBtn.innerHTML = '<i class="fas fa-save"></i> Update Requisition';
                submitBtn.className = 'btn-primary';
            }, 50);
        }
    } else if (type === 'appointment') {
        const records = JSON.parse(localStorage.getItem(dbName) || '[]');
        const record = records.find(r => r.id === id);
        if (record) {
            navigateTo('appointment');
            setTimeout(() => {
                const nameParts = record.name.split(' ');
                document.getElementById('first-name').value = nameParts[0] || '';
                document.getElementById('last-name').value = nameParts[1] || '';
                document.getElementById('appt-date').value = record.date;
                document.getElementById('appt-time').value = record.time;

                const formEl = document.getElementById('appointment-form');
                formEl.setAttribute('data-edit-id', id);

                document.querySelector('#mockview-appointment h3').innerHTML = `Edit Appointment Form <span style="color:#e74c3c; font-size:1rem;">(ID: ${id})</span>`;
                const submitBtn = document.querySelector('#appointment-form button[type="submit"]');
                submitBtn.innerHTML = '<i class="fas fa-save"></i> Update Appointment';
                submitBtn.className = 'btn-primary';
            }, 50);
        }
    } else if (type === 'patient') {
        const records = JSON.parse(localStorage.getItem(dbName) || '[]');
        const record = records.find(r => r.id === id);
        if (record) {
            navigateTo('patient');
            setTimeout(() => {
                document.getElementById('pat-first-name').value = record.firstName || '';
                document.getElementById('pat-last-name').value = record.lastName || '';
                document.getElementById('pat-cnic').value = record.cnic || '';

                // Form uses querySelectors for styling un-ID'd inputs
                const contactInput = document.querySelector('.form-grid input[type="tel"]');
                if (contactInput) contactInput.value = record.contact === 'N/A' ? '' : record.contact;

                const ageInput = document.querySelectorAll('.form-grid-3 input[type="number"]')[0];
                if (ageInput) ageInput.value = record.age === 'N/A' ? '' : record.age;

                const dateInput = document.querySelector('.form-grid input[type="date"]');
                if (dateInput) dateInput.value = record.entryDate;

                const formEl = document.getElementById('patient-form');
                if (formEl) formEl.setAttribute('data-edit-id', id);

                // Restore Weekly Reports mapping back into the form blocks
                const reports = JSON.parse(localStorage.getItem('patientReports') || '[]');
                const myReports = reports.filter(r => r.cnic === record.cnic);
                myReports.forEach(rp => {
                    const w = rp.week;
                    const dateEl = document.getElementById(`week-${w}-date`);
                    const doseEl = document.getElementById(`week-${w}-dose`);
                    const snEl = document.getElementById(`week-${w}-sn`);

                    if (dateEl) dateEl.value = rp.date;
                    if (snEl) snEl.value = rp.serial;
                    if (doseEl) doseEl.value = rp.dose.toString();
                });

                // Recalculate remaining amounts across the newly populated form
                if (window.updateRemainingDoses) window.updateRemainingDoses();

                document.querySelector('#mockview-patient h3').innerHTML = `Edit Patient Form <span style="color:#e74c3c; font-size:1rem;">(ID: ${id})</span>`;
                const submitBtn = document.querySelector('#patient-form button[type="submit"]');
                if (submitBtn) {
                    submitBtn.innerHTML = '<i class="fas fa-save"></i> Update Patient Details';
                }

                // Restore Special Doctor Fields
                const docRemarksEl = document.getElementById('doc-remarks');
                const caseAppYes = document.getElementById('case-app-yes');
                const caseAppNo = document.getElementById('case-app-no');

                if (docRemarksEl) docRemarksEl.value = record.docRemarks || '';
                if (record.caseApproved === 'yes' && caseAppYes) caseAppYes.checked = true;
                if (record.caseApproved === 'no' && caseAppNo) caseAppNo.checked = true;

                // Security Pass: Lock fields if Franchise
                const activeUserStr = sessionStorage.getItem('activeUser');
                const activeUserObj = activeUserStr ? JSON.parse(activeUserStr) : { role: 'Franchise' };
                if (activeUserObj.role !== 'Super Admin' && activeUserObj.role !== 'Doctor') {
                    if (docRemarksEl) docRemarksEl.disabled = true;
                    if (caseAppYes) caseAppYes.disabled = true;
                    if (caseAppNo) caseAppNo.disabled = true;
                }
            }, 100);
        }
    } else {
        alert("Edit functionality for this module is not yet wired.");
    }
};

window.renderDataTable = function (tableType) {
    const currentUser = document.querySelector('.username-display').textContent;
    const mockView = document.querySelector('.view.active');
    let tableHtml = '';

    if (tableType === 'order') {
        const activeUserStr = sessionStorage.getItem('activeUser');
        const activeUserObj = activeUserStr ? JSON.parse(activeUserStr) : { role: 'Franchise' };

        const allOrders = JSON.parse(localStorage.getItem('ordersData') || '[]');
        let myOrders = allOrders.filter(o => o.creator === currentUser);
        if (activeUserObj.role === 'Super Admin' || activeUserObj.role === 'Doctor') {
            myOrders = allOrders;
        }

        let rowsHtml = '';
        if (myOrders.length === 0) {
            rowsHtml = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 2rem;">No matching records found.</td></tr>`;
        } else {
            myOrders.forEach(o => {
                rowsHtml += `
                     <tr>
                         <td>${o.orderDate}</td>
                         <td>${o.branch}</td>
                         <td>${o.qty}</td>
                         <td>${o.reqBy}</td>
                         <td>${o.remarks}</td>
                         <td>${o.entryDate}</td>
                         <td>${o.id}</td>
                         <td>
                            <a href="#" onclick="editRecord('${o.id}', 'order')" style="color: var(--primary-color); margin-right: 10px;"><i class="fas fa-edit"></i> Edit</a>
                            <a href="#" onclick="deleteRecord('${o.id}', 'order')" style="color: #e74c3c;"><i class="fas fa-trash-alt"></i> Delete</a>
                         </td>
                     </tr>
                 `;
            });
        }

        tableHtml = `
            <div class="glass-card" style="max-width: 100%; text-align: left; padding: 2rem;">
                <!-- Aesthetic Top Controls -->
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem; flex-wrap: wrap; gap: 1rem;">
                    <div>
                        <span style="font-weight: 600;">Show</span> 
                        <select class="form-select" style="width: auto; display: inline-block; margin: 0 10px; padding: 5px;"><option>10</option><option>25</option></select>
                        <span style="font-weight: 600;">entries</span>
                    </div>
                    <div style="display: flex; gap: 15px; color: var(--text-muted); font-size: 0.9rem;">
                        <span style="cursor: pointer;"><i class="fas fa-print"></i> Print</span>
                        <span style="cursor: pointer;"><i class="fas fa-file-excel"></i> Excel</span>
                        <span style="cursor: pointer;"><i class="fas fa-file-csv"></i> CSV</span>
                        <span style="cursor: pointer;"><i class="fas fa-copy"></i> Copy</span>
                        <span style="cursor: pointer; color: var(--primary-color);"><i class="fas fa-plus"></i> New entry</span>
                    </div>
                    <div>
                        <span style="font-weight: 600; margin-right: 10px;">Search:</span>
                        <input type="text" class="form-input" style="width: 200px; display: inline-block; padding: 5px;">
                    </div>
                </div>

                <div style="overflow-x: auto;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.9rem;">
                        <thead>
                            <tr style="background: rgba(0,0,0,0.03);">
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Order Date &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Select Branch &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Quantity Requested &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Requested By &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Remarks &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Entry Date &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Entry ID &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                    </table>
                </div>
                <!-- Pagination footer -->
                <div style="margin-top: 1.5rem; color: var(--text-muted); font-size: 0.85rem;">
                    Showing 0 to 0 of 0 entries (filtered from ${allOrders.length} total entries system-wide)
                </div>
            </div>
        `;
    } else if (tableType === 'appointment') {
        const activeUserStr = sessionStorage.getItem('activeUser');
        const activeUserObj = activeUserStr ? JSON.parse(activeUserStr) : { role: 'Franchise' };

        const allAppts = JSON.parse(localStorage.getItem('appointmentsData') || '[]');
        let myAppts = allAppts.filter(a => a.creator === currentUser);
        if (activeUserObj.role === 'Super Admin' || activeUserObj.role === 'Doctor') {
            myAppts = allAppts;
        }

        let rowsHtml = '';
        if (myAppts.length === 0) {
            rowsHtml = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 2rem;">No matching records found.</td></tr>`;
        } else {
            myAppts.forEach(a => {
                rowsHtml += `
                     <tr>
                         <td>${a.date}</td>
                         <td>${a.creator} Branch</td>
                         <td>${a.name}</td>
                         <td>${a.date}</td>
                         <td>${a.time}</td>
                         <td><a href="#" style="color:var(--primary-color);">${a.slip}</a></td>
                         <td>${a.entryDate}</td>
                         <td>${a.id}</td>
                         <td>${a.creator}</td>
                         <td>
                            <a href="#" onclick="editRecord('${a.id}', 'appointment')" style="color: var(--primary-color); margin-right: 10px;"><i class="fas fa-edit"></i> Edit</a>
                            <a href="#" onclick="deleteRecord('${a.id}', 'appointment')" style="color: #e74c3c;"><i class="fas fa-trash-alt"></i> Delete</a>
                         </td>
                     </tr>
                 `;
            });
        }

        tableHtml = `
            <div class="glass-card" style="max-width: 100%; text-align: left; padding: 2rem;">
                <!-- Aesthetic Top Controls -->
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem; flex-wrap: wrap; gap: 1rem;">
                    <div><span style="font-weight: 600;">Show</span> <select class="form-select" style="width: auto; display: inline-block; margin: 0 10px; padding: 5px;"><option>10</option></select> <span style="font-weight: 600;">entries</span></div>
                    <div style="display: flex; gap: 15px; color: var(--text-muted); font-size: 0.9rem;">
                        <span style="cursor: pointer;"><i class="fas fa-print"></i> Print</span>
                        <span style="cursor: pointer;"><i class="fas fa-file-excel"></i> Excel</span>
                        <span style="cursor: pointer;"><i class="fas fa-copy"></i> Copy</span>
                        <span style="cursor: pointer; color: var(--primary-color);"><i class="fas fa-plus"></i> New entry</span>
                    </div>
                    <div><span style="font-weight: 600; margin-right: 10px;">Search:</span> <input type="text" class="form-input" style="width: 200px; display: inline-block; padding: 5px;"></div>
                </div>

                <div style="overflow-x: auto;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.9rem;">
                        <thead>
                            <tr style="background: rgba(0,0,0,0.03);">
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Date Of Appointment &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Select Branch &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Name &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Date &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Time &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Payment Slip &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Entry Date &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Entry ID &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">User &#9652;</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Actions</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            </div>
        `;
    } else if (tableType === 'patient') {
        const activeUserStr = sessionStorage.getItem('activeUser');
        const activeUserObj = activeUserStr ? JSON.parse(activeUserStr) : { role: 'Franchise' };

        const allPatients = JSON.parse(localStorage.getItem('patientsData') || '[]');
        let myPatients = allPatients.filter(p => p.creator === currentUser);
        if (activeUserObj.role === 'Super Admin' || activeUserObj.role === 'Doctor') {
            myPatients = allPatients;
        }

        let rowsHtml = '';
        if (myPatients.length === 0) {
            rowsHtml = `<tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 2rem;">No matching records found.</td></tr>`;
        } else {
            myPatients.forEach(p => {
                rowsHtml += `
                     <tr>
                         <td>${p.entryDate}</td>
                         <td>${p.firstName}</td>
                         <td>${p.lastName}</td>
                         <td>${p.creator}</td>
                         <td>${p.cnic}</td>
                         <td>${p.contact}</td>
                         <td>${p.age}</td>
                         <td><a href="#" onclick="editRecord('${p.id}', 'patient')" style="color:var(--primary-color); font-weight:bold;"><i class="fas fa-edit"></i> Edit</a></td>
                         <td><a href="#" onclick="deleteRecord('${p.id}', 'patient')" style="color:#e74c3c; font-weight:bold;"><i class="fas fa-trash-alt"></i> Delete</a></td>
                     </tr>
                 `;
            });
        }

        tableHtml = `
            <div class="glass-card" style="max-width: 100%; text-align: left; padding: 2rem;">
                <div style="overflow-x: auto;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.9rem;">
                        <thead>
                            <tr style="background: rgba(0,0,0,0.03);">
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Date</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">First</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Last</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Created By (User)</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">CNIC</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Contact Number</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Age</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Edit</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Delete</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            </div>
        `;
    }

    mockView.innerHTML = `
        <div class="dashboard-container">
            <header class="dashboard-header glass-header" style="margin-bottom: 2rem;">
                <div class="header-content">
                    <h2>Edit Update ${tableType.charAt(0).toUpperCase() + tableType.slice(1)} Forms</h2>
                    <button class="btn-outline btn-sm" onclick="navigateTo('edit-update')"><i class="fas fa-arrow-left"></i> Back to Hub</button>
                </div>
            </header>
            ${tableHtml}
        </div>
    `;
};

document.addEventListener('DOMContentLoaded', () => {
    // Theme Toggle Logic
    const themeToggleBtn = document.getElementById('theme-toggle');
    const htmlElement = document.documentElement;

    // Check for saved theme
    const savedTheme = localStorage.getItem('theme') || 'light';
    htmlElement.setAttribute('data-theme', savedTheme);

    themeToggleBtn.addEventListener('click', () => {
        const currentTheme = htmlElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';

        htmlElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
    });

    // Password Toggle Logic
    const togglePassword = document.getElementById('toggle-password');
    const passwordInput = document.getElementById('password');

    togglePassword.addEventListener('click', () => {
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);

        // Toggle icon
        togglePassword.classList.toggle('fa-eye');
        togglePassword.classList.toggle('fa-eye-slash');
    });

    // Seed default admin user if none exist
    let users = JSON.parse(localStorage.getItem('usersData') || '[]');
    if (users.length === 0) {
        users.push({
            username: 'admin',
            password: '123',
            role: 'Super Admin',
            branch: 'Head Office',
            permissions: {
                appointment: true,
                'edit-update': true,
                order: true,
                patient: true,
                medicine: true,
                reports: true,
                'user-management': true
            }
        });
        localStorage.setItem('usersData', JSON.stringify(users));
    }

    // Login Form Submit Logic
    const loginForm = document.getElementById('login-form');
    const loginView = document.getElementById('login-view');
    const dashboardView = document.getElementById('dashboard-view');
    const usernameInput = document.getElementById('username');
    const usernameDisplay = document.querySelector('.username-display');

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault(); // Prevent actual form submission

        const inputUser = usernameInput.value.trim();
        const inputPass = passwordInput.value.trim();

        if (inputUser && inputPass) {
            const allUsers = JSON.parse(localStorage.getItem('usersData') || '[]');
            const validUser = allUsers.find(u => u.username === inputUser && u.password === inputPass);

            if (validUser) {
                // Store active session
                sessionStorage.setItem('activeUser', JSON.stringify(validUser));

                // Update dashboard username text and icon
                usernameDisplay.textContent = validUser.username;
                const userIcon = document.querySelector('.user-profile .avatar i');
                if (validUser.role === 'Doctor') {
                    userIcon.className = 'fas fa-user-md';
                } else if (validUser.role === 'Super Admin') {
                    userIcon.className = 'fas fa-user-shield';
                } else {
                    userIcon.className = 'fas fa-store';
                }

                // Apply permissions to dashboard buttons
                const dashBtns = document.querySelectorAll('.dash-btn');
                dashBtns.forEach(btn => {
                    const mod = btn.getAttribute('data-module');
                    if (validUser.permissions && validUser.permissions[mod]) {
                        btn.style.display = 'flex';
                    } else {
                        btn.style.display = 'none';
                    }
                });

                // Add a small delay for a smooth transition feel
                const btn = loginForm.querySelector('button');
                const originalText = btn.innerHTML;
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Logging in...';
                btn.disabled = true;

                setTimeout(() => {
                    loginView.classList.remove('active');
                    setTimeout(() => {
                        loginView.classList.add('hidden');
                        dashboardView.classList.remove('hidden');
                        // Force reflow
                        void dashboardView.offsetWidth;
                        dashboardView.classList.add('active');
                    }, 500); // Wait for fade out

                    // Reset button
                    btn.innerHTML = originalText;
                    btn.disabled = false;
                    loginForm.reset();
                }, 800);
            } else {
                alert('Invalid Username or Password. Please try again.');
            }
        }
    });

    // Logout Logic
    const logoutBtn = document.getElementById('logout-btn');

    logoutBtn.addEventListener('click', () => {
        dashboardView.classList.remove('active');
        setTimeout(() => {
            dashboardView.classList.add('hidden');
            loginView.classList.remove('hidden');
            // Force reflow
            void loginView.offsetWidth;
            loginView.classList.add('active');
        }, 500);
    });
});

// Navigation Function for Dashboard Buttons
function navigateTo(module) {
    const moduleNames = {
        'appointment': 'Appointment Form',
        'edit-update': 'Edit Update Forms Data',
        'order': 'Order Form',
        'patient': 'Patient Form',
        'medicine': 'Medicine Serial Number',
        'reports': 'Serial Reports',
        'user-management': 'User Management'
    };

    // Create a mock page view layout
    const dashboardView = document.getElementById('dashboard-view');
    dashboardView.classList.add('hidden');
    dashboardView.classList.remove('active');

    // Clean up any lingering mock views
    document.querySelectorAll('.view[id^="mockview-"]').forEach(el => el.remove());

    // Make Mock view container
    const mockView = document.createElement('main');
    mockView.className = 'view active';
    mockView.id = `mockview-${module}`;

    let contentHtml = '';

    if (module === 'appointment') {
        contentHtml = `
            <div class="glass-card" style="max-width: 100%; text-align: left;">
                <h3 style="margin-bottom: 2rem; font-size: 1.8rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 1rem;">Client Appointment Details</h3>
                
                <form id="appointment-form" onsubmit="saveAppointmentRecord(event, '${module}')">
                    <div class="form-grid">
                        <div class="form-group">
                            <label for="first-name">First Name</label>
                            <input type="text" id="first-name" class="form-input" placeholder="e.g. Jane" required>
                        </div>
                        <div class="form-group">
                            <label for="last-name">Last Name</label>
                            <input type="text" id="last-name" class="form-input" placeholder="e.g. Doe" required>
                        </div>
                    </div>

                    <div class="form-grid">
                        <div class="form-group">
                            <label for="appt-date">Appointment Date</label>
                            <input type="date" id="appt-date" class="form-input" required>
                        </div>
                        <div class="form-group">
                            <label for="appt-time">Select Time</label>
                            <select id="appt-time" class="form-select" required>
                                <option value="" disabled selected>-- Choose Time Slot --</option>
                                <option value="09:00">09:00 - 10:00 AM</option>
                                <option value="10:00">10:00 - 11:00 AM</option>
                                <option value="11:00">11:00 - 12:00 PM</option>
                                <option value="12:00">12:00 - 01:00 PM</option>
                                <option value="13:00">01:00 - 02:00 PM</option>
                                <option value="14:00">02:00 - 03:00 PM</option>
                                <option value="15:00">03:00 - 04:00 PM</option>
                                <option value="16:00">04:00 - 05:00 PM</option>
                                <option value="17:00">05:00 - 06:00 PM</option>
                                <option value="18:00">06:00 - 07:00 PM</option>
                                <option value="19:00">07:00 - 08:00 PM</option>
                            </select>
                        </div>
                    </div>

                    <div class="form-group">
                        <label>Attach Payment Slip</label>
                        <div class="file-upload-area" onclick="document.getElementById('file-input').click()">
                            <i class="fas fa-cloud-upload-alt upload-icon"></i>
                            <div class="upload-text">Drop files here or Click to Select files</div>
                            <div class="upload-hint">Max. file size: 5 MB. Supported formats: JPG, PNG, PDF.</div>
                            <input type="file" id="file-input" style="display: none;" accept="image/*,.pdf">
                        </div>
                    </div>

                    <div class="form-actions">
                        <button type="submit" class="btn-primary" style="flex: 1;"><i class="fas fa-check"></i> Submit Appointment</button>
                    </div>
                </form>
            </div>
        `;
    } else if (module === 'order') {
        const currentUser = document.querySelector('.username-display').textContent;
        contentHtml = `
            <div class="glass-card" style="max-width: 100%; text-align: left;">
                <h3 style="margin-bottom: 2rem; font-size: 1.8rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 1rem;">Order Form</h3>
                
                <form id="order-form" onsubmit="saveOrderRecord(event, '${module}')">
                    <div class="form-grid-3">
                        <div class="form-group">
                            <label for="order-date">Order Date <span style="color: #e74c3c; font-size: 0.8rem;">(Required)</span></label>
                            <input type="date" id="order-date" class="form-input" required>
                        </div>
                        <div class="form-group">
                            <label for="order-branch">Select Branch <i class="fas fa-lock" style="font-size: 0.8rem; margin-left: 5px; color: var(--text-muted);" title="Locked to your account"></i></label>
                            <input type="text" id="order-branch" class="form-input" value="${currentUser} Branch" readonly style="background-color: rgba(0,0,0,0.05); color: var(--text-muted); cursor: not-allowed;">
                        </div>
                        <div class="form-group">
                            <label for="order-qty">Quantity Requested</label>
                            <input type="number" id="order-qty" class="form-input" placeholder="e.g. 100" min="1">
                        </div>
                    </div>

                    <div style="margin-bottom: 0.5rem; font-weight: 600; font-size: 0.95rem;">Requested By <span style="color: #e74c3c; font-size: 0.8rem;">(Required)</span></div>
                    <div class="form-grid">
                        <div class="form-group">
                            <input type="text" id="req-first-name" class="form-input" placeholder="First Name" required>
                        </div>
                        <div class="form-group">
                            <input type="text" id="req-last-name" class="form-input" placeholder="Last Name" required>
                        </div>
                    </div>

                    <div class="form-group" style="margin-bottom: 2rem;">
                        <label for="order-remarks">Remarks</label>
                        <textarea id="order-remarks" class="form-input" rows="6" placeholder="Enter any additional details or remarks here..."></textarea>
                    </div>

                    <div class="form-actions" style="justify-content: flex-start;">
                        <button type="submit" class="btn-outline" style="min-width: 200px;"><i class="fas fa-paper-plane"></i> Confirm Requisition</button>
                    </div>
                </form>
            </div>
        `;
    } else if (module === 'patient') {
        const serials = JSON.parse(localStorage.getItem('serialNumbers') || '[]');
        let serialOptions = '<option value="" disabled selected>Select Serial Number</option>';
        serials.forEach(s => {
            serialOptions += `<option value="${s.id}">${s.id} (${s.size}mg)</option>`;
        });

        // Generate the 50 weeks HTML
        let weeksHtml = '';
        for (let i = 1; i <= 50; i++) {
            weeksHtml += `
                <div style="margin-bottom: 2rem; padding: 1.5rem; border: 1px solid var(--glass-border); border-radius: 12px; background: rgba(0,0,0,0.02);">
                    <h4 style="margin-bottom: 1rem; color: var(--primary-color);">Week ${i}</h4>
                    <div class="form-grid-3">
                        <div class="form-group">
                            <label>Week ${i} Dose Start Date</label>
                            <input type="date" id="week-${i}-date" class="form-input">
                        </div>
                        <div class="form-group">
                            <label>Dosage</label>
                            <select id="week-${i}-dose" class="form-select" onchange="updateRemainingDoses()">
                                <option value="" disabled selected>Select Dose</option>
                                <option value="0.25">0.25 mg</option>
                                <option value="0.50">0.50 mg</option>
                                <option value="0.75">0.75 mg</option>
                                <option value="1">1 mg</option>
                                <option value="1.25">1.25 mg</option>
                                <option value="1.50">1.50 mg</option>
                                <option value="2">2 mg</option>
                                <option value="skip">skip</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                                <label style="margin-bottom: 0;">Serial Number</label>
                                <span id="week-${i}-remaining" style="font-size: 0.85rem; font-weight: 600; color: var(--primary-color);"></span>
                            </div>
                            <select id="week-${i}-sn" class="form-select" onchange="updateRemainingDoses()">
                                ${serialOptions}
                            </select>
                        </div>
                    </div>
                    
                    <div class="form-grid-6">
                        <div class="form-group">
                            <label style="font-size: 0.8rem;">Waist (in)</label>
                            <input type="number" step="0.1" class="form-input" placeholder="in">
                        </div>
                        <div class="form-group">
                            <label style="font-size: 0.8rem;">Arm (in)</label>
                            <input type="number" step="0.1" class="form-input" placeholder="in">
                        </div>
                        <div class="form-group">
                            <label style="font-size: 0.8rem;">Weight (kg)</label>
                            <input type="number" step="0.1" class="form-input" placeholder="kg">
                        </div>
                        <div class="form-group">
                            <label style="font-size: 0.8rem;">Chest (in)</label>
                            <input type="number" step="0.1" class="form-input" placeholder="in">
                        </div>
                        <div class="form-group">
                            <label style="font-size: 0.8rem;">Thigh (in)</label>
                            <input type="number" step="0.1" class="form-input" placeholder="in">
                        </div>
                        <div class="form-group">
                            <label style="font-size: 0.8rem;">BP (mmHg)</label>
                            <input type="text" class="form-input" placeholder="120/80">
                        </div>
                    </div>
                </div>
            `;
        }

        contentHtml = `
            <div class="glass-card" style="max-width: 100%; text-align: left;">
                <h3 style="margin-bottom: 2rem; font-size: 1.8rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 1rem;">Patient Information Form</h3>
                
                <form id="patient-form" onsubmit="savePatientRecord(event, '${module}')">
                    
                    <!-- Top Demographics -->
                    <div class="form-grid">
                        <div class="form-group">
                            <label>Date</label>
                            <input type="date" class="form-input" required>
                        </div>
                        <div class="form-group">
                            <label>CNIC</label>
                            <input type="text" id="pat-cnic" class="form-input" placeholder="CNIC Without Dashes" required>
                        </div>
                    </div>

                    <div class="form-grid-3">
                        <div class="form-group">
                            <label>Name</label>
                            <div style="display: flex; gap: 10px;">
                                <input type="text" id="pat-first-name" class="form-input" placeholder="First" required style="width: 50%;">
                                <input type="text" id="pat-last-name" class="form-input" placeholder="Last" required style="width: 50%;">
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Contact Number</label>
                            <input type="tel" class="form-input" required>
                        </div>
                        <div class="form-group">
                            <label>Age</label>
                            <input type="number" class="form-input" required>
                        </div>
                    </div>

                    <div class="form-grid-4">
                        <div class="form-group">
                            <label>Waist (in)</label>
                            <input type="number" step="0.1" class="form-input" placeholder="Inches">
                        </div>
                        <div class="form-group">
                            <label>Arm (in)</label>
                            <input type="number" step="0.1" class="form-input" placeholder="Inches">
                        </div>
                        <div class="form-group">
                            <label>Weight (kg)</label>
                            <input type="number" step="0.1" class="form-input" placeholder="Kg">
                        </div>
                        <div class="form-group">
                            <label>Height</label>
                            <input type="text" class="form-input" placeholder="eg. 5.6">
                        </div>
                    </div>

                    <div class="form-grid-3">
                        <div class="form-group">
                            <label>Chest (in)</label>
                            <input type="number" step="0.1" class="form-input" placeholder="Inches">
                        </div>
                        <div class="form-group">
                            <label>Thigh (in)</label>
                            <input type="number" step="0.1" class="form-input" placeholder="Inches">
                        </div>
                        <div class="form-group">
                            <label>BP Reading</label>
                            <input type="text" class="form-input" placeholder="120/80">
                        </div>
                    </div>

                    <div class="section-divider"></div>

                    <!-- Tests and Findings -->
                    <div class="form-grid-4">
                        <div class="form-group">
                            <label>Test</label>
                            <div class="checkbox-group" style="margin-bottom: 0.5rem;"><input type="checkbox"> RFT</div>
                            <div class="checkbox-group" style="margin-bottom: 0.5rem;"><input type="checkbox"> LFT</div>
                            <div class="checkbox-group" style="margin-bottom: 1rem;"><input type="checkbox"> CBC</div>
                            <button type="button" class="btn-outline btn-sm" style="width: fit-content;">Select All</button>
                        </div>
                        <div class="form-group">
                            <label>LFT Findings</label>
                            <input type="text" class="form-input">
                        </div>
                        <div class="form-group">
                            <label>CBC Findings</label>
                            <input type="text" class="form-input">
                        </div>
                        <div class="form-group">
                            <label>RFT Findings</label>
                            <input type="text" class="form-input">
                        </div>
                    </div>

                    <div class="form-group" style="margin-top: 1.5rem;">
                        <label>File Upload</label>
                        <div class="file-upload-area" onclick="document.getElementById('patient-file-input').click()" style="padding: 2rem;">
                            <i class="fas fa-cloud-upload-alt upload-icon" style="font-size: 2rem; margin-bottom: 0.5rem;"></i>
                            <div class="upload-text">Drop files here or Select files</div>
                            <div class="upload-hint">Max. file size: 512 MB.</div>
                            <input type="file" id="patient-file-input" style="display: none;" multiple>
                        </div>
                    </div>

                    <div class="form-group" id="doctor-remarks-container">
                        <label>Doctor's Remarks <span style="font-size:0.8rem; color:var(--text-muted);">(Doctors Only)</span></label>
                        <textarea id="doc-remarks" class="form-input" rows="3"></textarea>
                    </div>

                    <div class="form-group" style="margin-top: 1.5rem;" id="case-approved-container">
                        <label>Case Approved <span style="font-size:0.8rem; color:var(--text-muted);">(Doctors Only)</span></label>
                        <div style="display: flex; gap: 2rem;">
                            <div class="checkbox-group"><input type="radio" id="case-app-yes" name="case-approved" value="yes"> Yes</div>
                            <div class="checkbox-group"><input type="radio" id="case-app-no" name="case-approved" value="no"> No</div>
                        </div>
                    </div>

                    <div class="section-divider"></div>

                    <h3 style="margin-bottom: 2rem; font-size: 1.5rem;">Weekly Follow-Up Log</h3>
                    
                    <!-- 50 Weeks Rendered Here -->
                    ${weeksHtml}

                    <div class="form-actions" style="margin-top: 2rem; position: sticky; bottom: 20px; background: var(--glass-bg); padding: 15px; border-radius: 12px; backdrop-filter: blur(10px); z-index: 100; border: 1px solid var(--glass-border);">
                        <button type="submit" class="btn-primary"><i class="fas fa-save"></i> Save Patient File Data</button>
                    </div>
                </form>
            </div>
        `;
    } else if (module === 'medicine') {
        const currentUser = document.querySelector('.username-display').textContent;
        contentHtml = `
            <div class="glass-card" style="max-width: 100%; text-align: left;">
                <h3 style="margin-bottom: 2rem; font-size: 1.8rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 1rem;">Medicine Serial Number</h3>
                
                <form id="serial-form" onsubmit="saveSerialNumber(event, '${module}')">
                    
                    <div class="form-grid-3">
                        <div class="form-group">
                            <label for="med-serial">Serial Number <span style="color: #e74c3c; font-size: 0.8rem;">(Required)</span></label>
                            <input type="text" id="med-serial" class="form-input" placeholder="e.g. SN-A100" required>
                        </div>
                        <div class="form-group">
                            <label for="med-size">Bottle Quantity <span style="color: #e74c3c; font-size: 0.8rem;">(Required)</span></label>
                            <select id="med-size" class="form-select" required>
                                <option value="" disabled selected>Select Size</option>
                                <option value="2">2 mg</option>
                                <option value="4">4 mg</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="med-location">Usage Location <span style="color: #e74c3c; font-size: 0.8rem;">(Required)</span></label>
                            <select id="med-location" class="form-select" required>
                                <option value="" disabled selected>Select Location</option>
                                <option value="Clinic" selected>Clinic</option>
                                <option value="Dispensary">Dispensary</option>
                            </select>
                        </div>
                    </div>

                    <div class="form-grid">
                        <div class="form-group">
                            <label for="med-opened">Injection Bottle Opened On</label>
                            <input type="date" id="med-opened" class="form-input" onchange="calculateExpiry(this.value)" required>
                        </div>
                        <div class="form-group">
                            <label for="med-expiry">Expiry Date After Opening</label>
                            <input type="date" id="med-expiry" class="form-input" readonly style="background-color: rgba(0,0,0,0.05); color: var(--text-muted); cursor: not-allowed;" title="Auto-calculates to 8 weeks after opened date">
                        </div>
                    </div>

                    <div style="margin-bottom: 0.5rem; font-weight: 600; font-size: 0.95rem;">Opened By</div>
                    <div class="form-grid">
                        <div class="form-group">
                            <input type="text" id="ob-first-name" class="form-input" placeholder="First Name">
                        </div>
                        <div class="form-group">
                            <input type="text" id="ob-last-name" class="form-input" placeholder="Last Name">
                        </div>
                    </div>

                    <div class="form-group" style="margin-bottom: 2rem;">
                        <label for="med-damage">Damage / Issues</label>
                        <select id="med-damage" class="form-select">
                            <option value="No" selected>No</option>
                            <option value="Yes">Yes</option>
                        </select>
                    </div>

                    <div class="form-group" style="margin-bottom: 2rem;">
                        <label for="med-branch">Select Branch <i class="fas fa-lock" style="font-size: 0.8rem; margin-left: 5px; color: var(--text-muted);" title="Locked to your account"></i></label>
                        <input type="text" id="med-branch" class="form-input" value="${currentUser} Branch" readonly style="background-color: rgba(0,0,0,0.05); color: var(--text-muted); cursor: not-allowed;">
                    </div>

                    <div class="form-group" style="margin-bottom: 2rem;">
                        <label for="med-comments">Comments</label>
                        <textarea id="med-comments" class="form-input" rows="4" placeholder="Any additional comments..."></textarea>
                    </div>

                    <div class="form-actions" style="justify-content: flex-start;">
                        <button type="submit" class="btn-primary" style="max-width: 250px;"><i class="fas fa-save"></i> Save Serial Number</button>
                    </div>
                </form>
            </div>
        `;
    } else if (module === 'reports') {
        const currentUser = document.querySelector('.username-display').textContent;
        const activeUserStr = sessionStorage.getItem('activeUser');
        const activeUserObj = activeUserStr ? JSON.parse(activeUserStr) : { role: 'Franchise' };

        // Calculate dynamic table rows based on saved reports
        let reports = JSON.parse(localStorage.getItem('patientReports') || '[]');
        const serials = JSON.parse(localStorage.getItem('serialNumbers') || '[]');
        const patients = JSON.parse(localStorage.getItem('patientsData') || '[]');

        // Branch Level Security Filter
        if (activeUserObj.role !== 'Super Admin' && activeUserObj.role !== 'Doctor') {
            const myPatientCnics = patients.filter(p => p.creator === currentUser).map(p => p.cnic);
            reports = reports.filter(r => myPatientCnics.includes(r.cnic));
        }

        // Build Serial Reference Dictionary (ID -> Size)
        const serialUsage = {};
        serials.forEach(s => { serialUsage[s.id] = parseFloat(s.size); });

        // Calculate current remaining for each serial based on all reports
        reports.forEach(r => {
            if (serialUsage[r.serial] !== undefined) {
                serialUsage[r.serial] -= r.dose;
            }
        });

        let tableRowsHtml = '';
        if (reports.length === 0) {
            tableRowsHtml = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">No reporting data available. Add entries via Patient Information Form.</td></tr>`;
        } else {
            reports.forEach(report => {
                const snObj = serials.find(s => s.id === report.serial);
                // Expiry Logic: 8 weeks from order date (mock logic relies on SN data existing)
                // For UI demo, if Expiry is found via a mock object or we just show a calculated string
                const expiry = "Auto-Calculated in DB";
                const size = snObj ? snObj.size : 'Unknown';

                let remaining = serialUsage[report.serial] !== undefined ? serialUsage[report.serial] : 0;
                let statusSpan = remaining <= 0 ? `<span style="color: #27ae60; font-weight: bold;">Complete</span>` : `<span style="color: var(--primary-color);">Active</span>`;

                tableRowsHtml += `
                    <tr>
                        <td style="font-weight: 500;">${report.name}</td>
                        <td>${report.date}</td>
                        <td style="color: var(--text-muted);">${report.cnic}</td>
                        <td>Week ${report.week}</td>
                        <td style="font-family: monospace;">${report.serial}</td>
                        <td>${size} mg</td>
                        <td>${report.dose} mg</td>
                        <td style="font-size: 0.9em; color: var(--text-muted);">View SN Details</td>
                        <td>${statusSpan}</td>
                    </tr>
                `;
            });
        }

        contentHtml = `
            <div class="glass-card" style="max-width: 100%; text-align: left;">
                <h3 style="margin-bottom: 2rem; font-size: 1.8rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 1rem;">Serial Reports</h3>
                
                <!-- Search and Filters Top Bar -->
                <div style="background: rgba(var(--primary-color-rgb), 0.05); padding: 1.5rem; border-radius: 12px; margin-bottom: 2rem; border: 1px solid var(--glass-border);">
                    <div class="form-grid-3">
                        <input type="text" class="form-input" placeholder="Search Name">
                        <input type="text" class="form-input" placeholder="Search CNIC">
                        <input type="text" class="form-input" placeholder="Search Serial">
                    </div>
                    <select class="form-select" style="margin-bottom: 1rem;"><option>All Weeks</option></select>
                    <input type="date" class="form-input" style="margin-bottom: 1rem;">
                    <input type="date" class="form-input" style="margin-bottom: 1rem;">
                    <select class="form-select" style="margin-bottom: 1.5rem;">
                        <option>All Statuses</option>
                        <option>Active</option>
                        <option>Complete</option>
                    </select>
                    <div style="display: flex; gap: 10px;">
                        <button class="btn-outline btn-sm">Reset</button>
                        <button class="btn-outline btn-sm" style="color: #e74c3c; border-color: #e74c3c;">Export CSV</button>
                        <button class="btn-primary btn-sm" style="background: #f1c40f; color: #333; border: none;">Import CSV</button>
                    </div>
                </div>

                <!-- Report Table -->
                <div style="overflow-x: auto;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left;">
                        <thead>
                            <tr style="border-bottom: 2px solid var(--glass-border);">
                                <th style="padding: 1rem; color: var(--primary-color);">Name</th>
                                <th style="padding: 1rem; color: var(--primary-color);">Date</th>
                                <th style="padding: 1rem; color: var(--primary-color);">CNIC</th>
                                <th style="padding: 1rem; color: var(--primary-color);">Week</th>
                                <th style="padding: 1rem; color: var(--primary-color);">Serial</th>
                                <th style="padding: 1rem; color: var(--primary-color);">Size</th>
                                <th style="padding: 1rem; color: var(--primary-color);">Dose</th>
                                <th style="padding: 1rem; color: var(--primary-color);">Expiry</th>
                                <th style="padding: 1rem; color: var(--primary-color);">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${tableRowsHtml}
                        </tbody>
                    </table>
                </div>

                <div style="margin-top: 2rem; text-align: right; color: var(--text-muted); font-size: 0.8rem;">
                    All rights reserved
                </div>
            </div>
        `;
    } else if (module === 'edit-update') {
        const activeUserStr = sessionStorage.getItem('activeUser');
        const activeUserObj = activeUserStr ? JSON.parse(activeUserStr) : { role: 'Franchise' };

        // Hide Order Form edit button if the user is a Doctor
        const orderStyle = activeUserObj.role === 'Doctor' ? 'display: none;' : '';

        contentHtml = `
            <div style="display: flex; gap: 2rem; justify-content: center; align-items: center; flex-wrap: wrap; margin-top: 3rem;">
                
                <div class="glass-card" style="${orderStyle} cursor: pointer; transition: transform 0.3s; padding: 3rem 2rem; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; box-shadow: 0 10px 30px rgba(118, 75, 162, 0.4);" onclick="renderDataTable('order')" onmouseover="this.style.transform='translateY(-5px)'" onmouseout="this.style.transform='translateY(0)'">
                    <h3 style="margin: 0; font-size: 1.2rem; letter-spacing: 1px; line-height: 1.5;">VIEW EDIT ORDER<br>FORM</h3>
                </div>

                <div class="glass-card" style="cursor: pointer; transition: transform 0.3s; padding: 3rem 2rem; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; box-shadow: 0 10px 30px rgba(118, 75, 162, 0.4);" onclick="renderDataTable('appointment')" onmouseover="this.style.transform='translateY(-5px)'" onmouseout="this.style.transform='translateY(0)'">
                    <h3 style="margin: 0; font-size: 1.2rem; letter-spacing: 1px; line-height: 1.5;">VIEW EDIT<br>APPOINTMENT FORM</h3>
                </div>

                <div class="glass-card" style="cursor: pointer; transition: transform 0.3s; padding: 3rem 2rem; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; box-shadow: 0 10px 30px rgba(118, 75, 162, 0.4);" onclick="renderDataTable('patient')" onmouseover="this.style.transform='translateY(-5px)'" onmouseout="this.style.transform='translateY(0)'">
                    <h3 style="margin: 0; font-size: 1.2rem; letter-spacing: 1px; line-height: 1.5;">VIEW EDIT PATIENT<br>FORM</h3>
                </div>

                </div>

            </div>
        `;
    } else if (module === 'user-management') {
        const users = JSON.parse(localStorage.getItem('usersData') || '[]');
        let userTableRows = '';
        users.forEach(u => {
            userTableRows += `
                <tr>
                    <td>${u.username}</td>
                    <td>${u.role}</td>
                    <td>${u.branch}</td>
                    <td style="font-size: 0.8em; color: var(--text-muted);">${Object.keys(u.permissions).filter(k => u.permissions[k]).join(', ')}</td>
                    <td><a href="#" onclick="changeUserPassword('${u.username}')" style="color:var(--primary-color); font-weight:bold;"><i class="fas fa-key"></i> Pass</a></td>
                </tr>
            `;
        });

        contentHtml = `
            <div class="glass-card" style="max-width: 100%; text-align: left;">
                <h3 style="margin-bottom: 2rem; font-size: 1.8rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 1rem;">User Management</h3>
                
                <form id="user-form" onsubmit="saveUserRecord(event)" style="margin-bottom: 3rem;">
                    
                    <div class="form-grid-4">
                        <div class="form-group">
                            <label>Username</label>
                            <input type="text" id="new-username" class="form-input" placeholder="e.g. data_darbar" required>
                        </div>
                        <div class="form-group">
                            <label>Password</label>
                            <input type="text" id="new-password" class="form-input" placeholder="Set Password" required>
                        </div>
                        <div class="form-group">
                            <label>Role</label>
                            <select id="new-role" class="form-select" required onchange="
                                const isDoctor = this.value === 'Doctor';
                                const branchInput = document.getElementById('new-branch');
                                if (isDoctor) {
                                    branchInput.value = 'All Branches';
                                    branchInput.disabled = true;
                                    branchInput.parentElement.style.opacity = '0.5';
                                    
                                    // Set strict Doctor permissions
                                    document.getElementById('perm-appt').checked = true;
                                    document.getElementById('perm-patient').checked = true;
                                    document.getElementById('perm-edit').checked = true;
                                    
                                    document.getElementById('perm-order').checked = false;
                                    document.getElementById('perm-medicine').checked = false;
                                    document.getElementById('perm-reports').checked = false;
                                } else {
                                    branchInput.value = '';
                                    branchInput.disabled = false;
                                    branchInput.parentElement.style.opacity = '1';
                                    
                                    // Reset to default checked
                                    document.getElementById('perm-appt').checked = true;
                                    document.getElementById('perm-edit').checked = true;
                                    document.getElementById('perm-order').checked = true;
                                    document.getElementById('perm-patient').checked = true;
                                    document.getElementById('perm-medicine').checked = true;
                                    document.getElementById('perm-reports').checked = true;
                                }
                            ">
                                <option value="Franchise" selected>Franchise (Branch)</option>
                                <option value="Doctor">Doctor</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Branch Name</label>
                            <input type="text" id="new-branch" class="form-input" placeholder="e.g. Data Darbar Lahore" required>
                        </div>
                    </div>

                    <h4 style="margin: 1.5rem 0 1rem 0; color: var(--primary-color);">Module Access Privileges</h4>
                    <div class="form-grid-6" style="margin-bottom: 2rem;">
                        <div class="checkbox-group"><input type="checkbox" id="perm-appt" checked> Appointments</div>
                        <div class="checkbox-group"><input type="checkbox" id="perm-edit" checked> Edit Update Forms</div>
                        <div class="checkbox-group"><input type="checkbox" id="perm-order" checked> Order Form</div>
                        <div class="checkbox-group"><input type="checkbox" id="perm-patient" checked> Patient Form</div>
                        <div class="checkbox-group"><input type="checkbox" id="perm-medicine" checked> Medicine Serial</div>
                        <div class="checkbox-group"><input type="checkbox" id="perm-reports" checked> Serial Reports</div>
                    </div>

                    <div class="form-actions" style="justify-content: flex-start;">
                        <button type="submit" class="btn-primary" style="background: linear-gradient(135deg, #2c3e50, #000000); min-width: 250px;"><i class="fas fa-user-plus"></i> Create New User</button>
                    </div>
                </form>

                <h4 style="margin-bottom: 1rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 0.5rem;">Registered Users</h4>
                <div style="overflow-x: auto;">
                    <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.9rem;">
                        <thead>
                            <tr style="background: rgba(0,0,0,0.03);">
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Username</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Role</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Branch Name</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Permissions</th>
                                <th style="padding: 12px; border: 1px solid var(--glass-border);">Actions</th>
                            </tr>
                        </thead>
                        <tbody>${userTableRows}</tbody>
                    </table>
                </div>
            </div>
        `;
    } else {
        contentHtml = `
            <div class="glass-card" style="max-width: 100%; text-align: left;">
                <h3 style="margin-bottom: 1.5rem; font-size: 1.5rem;">Manage ${moduleNames[module]}</h3>
                <p style="color: var(--text-muted); margin-bottom: 2rem;">Here you would see tables, forms, and data related to the ${moduleNames[module]} module.</p>
                
                <!-- Mock Form Area -->
                <div class="input-group" style="max-width: 400px;">
                    <label>Search Data</label>
                    <div class="input-wrapper">
                        <i class="fas fa-search" style="left: 15px; position: absolute; color: var(--text-muted);"></i>
                        <input type="text" placeholder="Search records...">
                    </div>
                </div>
                <div style="margin-top: 2rem; padding: 3rem; border: 2px dashed var(--glass-border); border-radius: 12px; text-align: center; color: var(--text-muted);">
                    <i class="fas fa-database" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.5;"></i>
                    <p>No records found. Data table goes here.</p>
                </div>
            </div>
        `;
    }

    mockView.innerHTML = `
        <div class="dashboard-container">
            <header class="dashboard-header glass-header" style="margin-bottom: 2rem;">
                <div class="header-content">
                    <h2>${moduleNames[module]}</h2>
                    <button class="btn-outline btn-sm" onclick="returnToDashboard('${module}')"><i class="fas fa-arrow-left"></i> Back to Dashboard</button>
                    </div>
                </header>
            ${contentHtml}
        </div >
            `;

    document.getElementById('app').appendChild(mockView);

    // Apply security disables to newly created forms
    if (module === 'patient') {
        const activeUserStr = sessionStorage.getItem('activeUser');
        const activeUserObj = activeUserStr ? JSON.parse(activeUserStr) : { role: 'Franchise' };
        if (activeUserObj.role !== 'Doctor' && activeUserObj.role !== 'Super Admin') {
            const docRemarksEl = document.getElementById('doc-remarks');
            const caseAppYes = document.getElementById('case-app-yes');
            const caseAppNo = document.getElementById('case-app-no');
            if (docRemarksEl) docRemarksEl.disabled = true;
            if (caseAppYes) caseAppYes.disabled = true;
            if (caseAppNo) caseAppNo.disabled = true;
        }
    }
}

// Function to return to the main dashboard
function returnToDashboard(module) {
    const mockView = document.getElementById(`mockview-${module}`);
    if (mockView) {
        mockView.remove();
    }
    // Defensive cleanup
    document.querySelectorAll('.view[id^="mockview-"]').forEach(el => el.remove());
    const dashboardView = document.getElementById('dashboard-view');
    dashboardView.classList.remove('hidden');
    // Force reflow
    void dashboardView.offsetWidth;
    dashboardView.classList.add('active');
}
