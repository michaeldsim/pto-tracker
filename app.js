// PTO Calculator Application
class PTOCalculator {
    constructor() {
        this.config = this.loadConfig();
        this.ptoUsage = this.loadPTOUsage();
        this.currentMonth = new Date();
        this.initializeEventListeners();
        this.setDefaultStartDate();
    }
    // Set default start date to today
    setDefaultStartDate() {
        const startDateInput = document.getElementById('start-date');
        if (!startDateInput.value) {
            const today = new Date();
            startDateInput.value = today.toISOString().split('T')[0];
        }
    }

    // Initialize all event listeners
    initializeEventListeners() {
        document.getElementById('config-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleConfigSubmit();
        });

        document.getElementById('reset-btn').addEventListener('click', () => {
            this.resetConfig();
        });

        document.getElementById('prev-month').addEventListener('click', () => {
            this.changeMonth(-1);
        });

        document.getElementById('next-month').addEventListener('click', () => {
            this.changeMonth(1);
        });

        document.getElementById('pto-usage-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handlePTOUsageSubmit();
        });
    }

    // Handle config form submission
    handleConfigSubmit() {
        this.config = {
            startingBalance: parseFloat(document.getElementById('starting-balance').value),
            accrualRate: parseFloat(document.getElementById('accrual-rate').value),
            accrualFrequency: document.getElementById('accrual-frequency').value,
            accrualDay: parseInt(document.getElementById('accrual-day').value),
            startDate: new Date(document.getElementById('start-date').value),
            maxCap: document.getElementById('max-cap').value ? parseFloat(document.getElementById('max-cap').value) : null
        };

        this.saveConfig();
        this.currentMonth = new Date();
        this.renderCalendar();
        document.getElementById('calendar-section').style.display = 'block';
    }

    // Reset configuration
    resetConfig() {
        localStorage.removeItem('ptoConfig');
        localStorage.removeItem('ptoUsage');
        this.config = {};
        this.ptoUsage = [];
        document.getElementById('config-form').reset();
        this.setDefaultStartDate();
        document.getElementById('calendar-section').style.display = 'none';
        this.renderPTOUsageList();
    }

    // Change displayed month
    changeMonth(direction) {
        this.currentMonth = new Date(
            this.currentMonth.getFullYear(),
            this.currentMonth.getMonth() + direction,
            1
        );
        this.renderCalendar();
    }

    // Calculate if a date is an accrual date
    isAccrualDate(date) {
        const dayOfWeek = date.getDay();
        if (dayOfWeek !== this.config.accrualDay) {
            return false;
        }

        const startDate = new Date(this.config.startDate);
        startDate.setHours(0, 0, 0, 0);
        const checkDate = new Date(date);
        checkDate.setHours(0, 0, 0, 0);

        if (checkDate < startDate) {
            return false;
        }

        // Find the first accrual date on or after start date
        const firstAccrualDate = new Date(startDate);
        const daysUntilAccrualDay = (this.config.accrualDay - startDate.getDay() + 7) % 7;
        firstAccrualDate.setDate(startDate.getDate() + daysUntilAccrualDay);

        // Calculate days from first accrual date
        const diffTime = checkDate - firstAccrualDate;
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        let isAccrual = false;

        switch (this.config.accrualFrequency) {
            case 'weekly':
                isAccrual = diffDays % 7 === 0;
                break;
            case 'biweekly':
                isAccrual = diffDays % 14 === 0;
                break;
            case 'semimonthly':
                // Approximate: 1st and 15th that match accrual day
                isAccrual = date.getDate() === 1 || date.getDate() === 15;
                break;
            case 'monthly':
                // Check if it's the first occurrence of accrual day in the month
                const firstDayOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
                const firstAccrualDayOfMonth = new Date(firstDayOfMonth);
                const daysUntilAccrual = (this.config.accrualDay - firstDayOfMonth.getDay() + 7) % 7;
                firstAccrualDayOfMonth.setDate(1 + daysUntilAccrual);
                isAccrual = date.getDate() === firstAccrualDayOfMonth.getDate();
                break;
            default:
                isAccrual = false;
        }

        return isAccrual;
    }

    // Calculate PTO balance for a specific date
    calculateBalanceForDate(date) {
        let balance = this.config.startingBalance;
        const checkDate = new Date(date);
        checkDate.setHours(0, 0, 0, 0);

        const startDate = new Date(this.config.startDate);
        startDate.setHours(0, 0, 0, 0);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Find the earliest date we need to consider
        let earliestDate = new Date(Math.min(startDate.getTime(), today.getTime()));

        // Also check if there's PTO usage before our earliest date
        if (this.ptoUsage.length > 0) {
            const earliestUsage = new Date(this.ptoUsage[0].date);
            if (earliestUsage < earliestDate) {
                earliestDate = earliestUsage;
            }
        }

        // If check date is before earliest date, return starting balance
        if (checkDate < earliestDate) {
            return balance;
        }

        // Iterate through each day from earliest date to check date
        const currentDate = new Date(earliestDate);

        while (currentDate <= checkDate) {
            // Check if this is an accrual date (only after start date)
            if (currentDate >= startDate && this.isAccrualDate(currentDate)) {
                balance += this.config.accrualRate;

                // Apply cap if set
                if (this.config.maxCap && balance > this.config.maxCap) {
                    balance = this.config.maxCap;
                }
            }

            // Check for PTO usage on this date
            const dateStr = this.formatDate(currentDate);
            const usage = this.ptoUsage.find(u => u.date === dateStr);
            if (usage) {
                balance -= usage.hours;
            }

            currentDate.setDate(currentDate.getDate() + 1);
        }

        return Math.max(0, balance);
    }

    // Format date as YYYY-MM-DD
    formatDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    // Render the calendar
    renderCalendar() {
        const year = this.currentMonth.getFullYear();
        const month = this.currentMonth.getMonth();

        // Update month display
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                           'July', 'August', 'September', 'October', 'November', 'December'];
        document.getElementById('current-month').textContent = `${monthNames[month]} ${year}`;

        const calendarGrid = document.getElementById('calendar-grid');
        calendarGrid.innerHTML = '';

        // Get first day of month and number of days
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const daysInMonth = lastDay.getDate();
        const startingDayOfWeek = firstDay.getDay();

        // Add day headers
        const dayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        dayHeaders.forEach(day => {
            const header = document.createElement('div');
            header.className = 'day-header';
            header.style.fontWeight = '700';
            header.style.textAlign = 'center';
            header.style.padding = '10px';
            header.style.color = '#667eea';
            header.textContent = day;
            calendarGrid.appendChild(header);
        });

        // Add empty cells for days before month starts
        for (let i = 0; i < startingDayOfWeek; i++) {
            const emptyDay = document.createElement('div');
            emptyDay.className = 'calendar-day other-month';
            calendarGrid.appendChild(emptyDay);
        }

        // Add days of the month
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const dayElement = this.createDayElement(date, today);
            calendarGrid.appendChild(dayElement);
        }
    }

    // Create a single day element
    createDayElement(date, today) {
        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day';

        const dateStr = this.formatDate(date);
        const isToday = this.formatDate(date) === this.formatDate(today);
        const isAccrual = this.isAccrualDate(date);
        const usage = this.ptoUsage.find(u => u.date === dateStr);

        if (isToday) {
            dayElement.classList.add('today');
        }
        if (isAccrual) {
            dayElement.classList.add('accrual-day');
        }
        if (usage) {
            dayElement.classList.add('has-usage');
        }

        // Day number
        const dayNumber = document.createElement('div');
        dayNumber.className = 'day-number';
        dayNumber.textContent = date.getDate();
        dayElement.appendChild(dayNumber);

        // Day info
        const dayInfo = document.createElement('div');
        dayInfo.className = 'day-info';

        // Calculate balance for end of this day
        const balance = this.calculateBalanceForDate(date);

        const balanceDiv = document.createElement('div');
        balanceDiv.className = 'pto-balance';
        balanceDiv.textContent = `Balance: ${balance.toFixed(1)}h`;
        dayInfo.appendChild(balanceDiv);

        if (isAccrual) {
            const accrualDiv = document.createElement('div');
            accrualDiv.className = 'accrual-indicator';
            accrualDiv.textContent = `+${this.config.accrualRate}h`;
            dayInfo.appendChild(accrualDiv);
        }

        if (usage) {
            const usageDiv = document.createElement('div');
            usageDiv.className = 'usage-indicator';
            usageDiv.textContent = `-${usage.hours}h`;
            dayInfo.appendChild(usageDiv);

            if (usage.note) {
                const noteDiv = document.createElement('div');
                noteDiv.style.fontSize = '0.75rem';
                noteDiv.style.fontStyle = 'italic';
                noteDiv.textContent = usage.note;
                dayInfo.appendChild(noteDiv);
            }
        }

        dayElement.appendChild(dayInfo);
        return dayElement;
    }

    // Handle PTO usage form submission
    handlePTOUsageSubmit() {
        const date = document.getElementById('usage-date').value;
        const hours = parseFloat(document.getElementById('usage-hours').value);
        const note = document.getElementById('usage-note').value;

        const usage = {
            date,
            hours,
            note: note || ''
        };

        // Remove existing usage for this date if any
        this.ptoUsage = this.ptoUsage.filter(u => u.date !== date);

        // Add new usage
        this.ptoUsage.push(usage);
        this.ptoUsage.sort((a, b) => new Date(a.date) - new Date(b.date));

        this.savePTOUsage();
        this.renderCalendar();
        this.renderPTOUsageList();

        // Reset form
        document.getElementById('pto-usage-form').reset();
    }

    // Render PTO usage list
    renderPTOUsageList() {
        const listElement = document.getElementById('pto-usage-list');

        if (this.ptoUsage.length === 0) {
            listElement.innerHTML = '<p style="color: #999; font-style: italic;">No PTO usage recorded yet.</p>';
            return;
        }

        listElement.innerHTML = '';

        this.ptoUsage.forEach((usage, index) => {
            const usageItem = document.createElement('div');
            usageItem.className = 'usage-item';

            const usageInfo = document.createElement('div');
            usageInfo.className = 'usage-info';

            const dateDiv = document.createElement('div');
            dateDiv.className = 'usage-date';
            const dateObj = new Date(usage.date + 'T00:00:00');
            dateDiv.textContent = dateObj.toLocaleDateString('en-US', {
                weekday: 'short',
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
            usageInfo.appendChild(dateDiv);

            const detailsDiv = document.createElement('div');
            detailsDiv.className = 'usage-details';
            detailsDiv.textContent = `${usage.hours} hours${usage.note ? ' - ' + usage.note : ''}`;
            usageInfo.appendChild(detailsDiv);

            usageItem.appendChild(usageInfo);

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'btn-delete';
            deleteBtn.textContent = 'Delete';
            deleteBtn.onclick = () => this.deletePTOUsage(index);
            usageItem.appendChild(deleteBtn);

            listElement.appendChild(usageItem);
        });
    }

    // Delete PTO usage entry
    deletePTOUsage(index) {
        this.ptoUsage.splice(index, 1);
        this.savePTOUsage();
        this.renderCalendar();
        this.renderPTOUsageList();
    }

    // Save config to localStorage
    saveConfig() {
        localStorage.setItem('ptoConfig', JSON.stringify({
            ...this.config,
            startDate: this.config.startDate.toISOString()
        }));
    }

    // Load config from localStorage
    loadConfig() {
        const saved = localStorage.getItem('ptoConfig');
        if (saved) {
            const config = JSON.parse(saved);
            config.startDate = new Date(config.startDate);

            // Populate form
            document.getElementById('starting-balance').value = config.startingBalance;
            document.getElementById('accrual-rate').value = config.accrualRate;
            document.getElementById('accrual-frequency').value = config.accrualFrequency;
            document.getElementById('accrual-day').value = config.accrualDay;
            document.getElementById('start-date').value = this.formatDate(config.startDate);
            if (config.maxCap) {
                document.getElementById('max-cap').value = config.maxCap;
            }

            // Show calendar
            setTimeout(() => {
                document.getElementById('calendar-section').style.display = 'block';
                this.renderCalendar();
                this.renderPTOUsageList();
            }, 100);

            return config;
        }
        return {};
    }

    // Save PTO usage to localStorage
    savePTOUsage() {
        localStorage.setItem('ptoUsage', JSON.stringify(this.ptoUsage));
    }

    // Load PTO usage from localStorage
    loadPTOUsage() {
        const saved = localStorage.getItem('ptoUsage');
        return saved ? JSON.parse(saved) : [];
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new PTOCalculator();
});
