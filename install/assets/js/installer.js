document.addEventListener('DOMContentLoaded', () => {
    const steps = document.querySelectorAll('.step-content');
    const indicators = document.querySelectorAll('.step');
    let currentStep = 0;

    // Helper: Show specific step
    function showStep(index) {
        steps.forEach((step, i) => {
            step.classList.toggle('active', i === index);
            indicators[i].classList.toggle('active', i === index);
            if (i < index) indicators[i].classList.add('completed');
        });
        currentStep = index;
    }

    // Helper: Show Error
    function showError(stepId, msg) {
        const step = document.getElementById(stepId);
        const errBox = step.querySelector('.error-message');
        if (errBox) {
            errBox.textContent = msg;
            errBox.style.display = 'block';
        }
    }

    // Step 1: Environment Check -> Database Config
    window.nextStep1 = function() {
        // In a real scenario, we might want to re-check via AJAX, but the PHP rendered checks are static.
        // If any critical check failed (marked in UI), we should block. 
        // For this demo, assuming PHP blocked the button if needed.
        showStep(1);
    };

    // Step 2: Database Config -> Verify & Install
    const dbForm = document.getElementById('db-form');
    dbForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = dbForm.querySelector('button');
        const originalText = btn.textContent;
        btn.textContent = 'Verifying & Installing...';
        btn.disabled = true;

        const formData = new FormData(dbForm);
        formData.append('action', 'install');

        try {
            const response = await fetch('install.php', {
                method: 'POST',
                body: formData
            });
            
            const result = await response.json();
            
            if (result.status === 'success') {
                showStep(2); // Success Step
            } else {
                showError('step-2', result.message || 'Installation failed. Check your database credentials.');
                btn.textContent = originalText;
                btn.disabled = false;
            }
        } catch (error) {
            showError('step-2', 'Network error. Please try again.');
            btn.textContent = originalText;
            btn.disabled = false;
        }
    });
});
