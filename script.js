// Game state
let selectedCategories = null; // Array of 3 selected category indices
let selectedCategoryNames = []; // Names of selected categories
let playerNames = []; // Names of players for each category (in order of input)
let playerCategoryMap = {}; // Maps player name to their category index
let players = []; // Array of player objects: {name, order, categoryIndex, categoryName, categoryColor, score}
let buttonColors = []; // Dynamic button colors based on selection
let allQuestions = []; // All questions in order
let buttonToQuestionMap = []; // Maps button number (1-72) to question index
let buttonToCategoryMap = {}; // Maps button number to category info

// Track which buttons have been answered correctly
const answeredButtons = new Set();
const usedButtons = new Set(); // Buttons that have been clicked (dark grey)
const silverToGoldButtons = new Set(); // Silver buttons that are actually gold (3 out of 12)

// Track current question button number
let currentQuestionNumber = null;
let currentButtonColor = null; // Color of current button
let currentButtonCategory = null; // Category info for current button
let currentPlayerIndex = 0; // Index of current player
let currentRound = 0; // Current round (1-12)

// Track points and hints for current question
let currentPoints = 5;
let hintsShown = 0;

// Game state
let isPreviewMode = false; // True during 30-second preview
let previewTimer = null;

// Shuffle array function (Fisher-Yates algorithm)
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}

// Initialize the game
document.addEventListener('DOMContentLoaded', function() {
    // Check if categories are already selected
    const savedSelection = localStorage.getItem('categorySelection');
    if (savedSelection) {
        const selection = JSON.parse(savedSelection);
        selectedCategories = selection.categories;
        selectedCategoryNames = selection.categoryNames;
        playerNames = selection.playerNames;
        
        // Load saved button mapping if exists and has correct length (72)
        const savedMapping = localStorage.getItem('buttonMapping');
        if (savedMapping) {
            const parsedMapping = JSON.parse(savedMapping);
            // Only use saved mapping if it has 72 buttons (new format)
            if (parsedMapping && parsedMapping.length === 72) {
                buttonToQuestionMap = parsedMapping;
            } else {
                // Clear old mapping to force recreation
                localStorage.removeItem('buttonMapping');
                buttonToQuestionMap = [];
            }
        }
        
        // Load saved silverToGoldButtons if exists
        const savedSilverToGold = localStorage.getItem('silverToGoldButtons');
        if (savedSilverToGold) {
            const parsed = JSON.parse(savedSilverToGold);
            silverToGoldButtons.clear();
            parsed.forEach(btn => silverToGoldButtons.add(btn));
            console.log('Loaded silverToGoldButtons from localStorage:', Array.from(silverToGoldButtons));
        }
        
        initializeGame();
        showCategoryModal();
    }
    setupQuestionPage();
});

function showCategoryModal() {
    // breakpoint;
    const modal = document.getElementById('categoryModal');
    if (!modal) return;
    
    modal.classList.remove('hidden');
    
    const nameInputs = document.querySelectorAll('.player-name-input');
    const startButton = document.getElementById('startGameButton');
    const categoryItems = document.querySelectorAll('.category-item');

    if (!startButton) return;
    // Update start button state and visual feedback
    function updateStartButton() {
        // Count how many inputs have at least one character (any character, including spaces)
        let filledCount = 0;
        
        nameInputs.forEach(input => {
            // Check if input has at least one character
            if (input.value && input.value.length > 0) {
                filledCount++;
            }
        });
        // Update visual state of category items
        categoryItems.forEach(item => {
            const input = item.querySelector('.player-name-input');
            if (input && input.value && input.value.length > 0) {
                item.classList.add('selected');
                item.disabled = false;
            } else {
                item.classList.remove('selected');
                item.disabled = true;
            }
        });
        
        // Enable start button if at least 2 inputs have at least one character
        const shouldEnable = filledCount >= 2;
        startButton.disabled = !shouldEnable;
        
        // Add visual feedback when ready
        if (shouldEnable) {
            startButton.classList.add('ready');
        } else {
            startButton.classList.remove('ready');
        }
    }
    
    // Listen to name input changes - use multiple events for better responsiveness
    nameInputs.forEach(input => {
        // Use input event for immediate feedback (fires on every character typed)
        input.addEventListener('input', updateStartButton);
        
        // Also listen to keyup for cases where input might not fire
        input.addEventListener('keyup', updateStartButton);
        
        // Listen to paste events
        input.addEventListener('paste', function() {
            setTimeout(updateStartButton, 10);
        });
        
        // Listen to blur to catch any missed updates
        input.addEventListener('blur', updateStartButton);
        
        // Listen to change event
        input.addEventListener('change', updateStartButton);
    });
    
    // Start game button
    startButton.onclick = function() {
        // Get all inputs with values
        const filledInputs = Array.from(nameInputs).filter(input => input.value.trim() !== '');
        
        if (filledInputs.length < 2) {
            alert('Пожалуйста, введите имена минимум в 2 категории');
            return;
        }
        
        // Determine selected and unselected categories
        // IMPORTANT: Keep order of input (first entered = first player)
        const selectedIndices = [];
        const selectedNames = [];
        const names = [];
        const playerToCategory = {}; // Map player to their category index
        
        // Get inputs in order they appear (to preserve input order)
        const allInputs = Array.from(nameInputs);
        allInputs.forEach((input, index) => {
            if (input.value && input.value.trim() !== '') {
                const categoryItem = input.closest('.category-item');
                const categoryIndex = parseInt(categoryItem.dataset.categoryIndex);
                const categoryName = input.dataset.category;
                const playerName = input.value.trim();
                
                selectedIndices.push(categoryIndex);
                selectedNames.push(categoryName);
                names.push(playerName);
                playerToCategory[playerName] = categoryIndex;
            }
        });
        
        // Sort selected indices for game logic, but keep player order
        const sortedIndices = [...selectedIndices].sort();
        
        selectedCategories = sortedIndices;
        selectedCategoryNames = selectedNames;
        playerNames = names; // Keep in order of input
        playerCategoryMap = playerToCategory;
        
        // Create players array with full info
        players = [];
        const colorMap = {0: 'red', 1: 'green', 2: 'blue', 3: 'purple', 4: 'orange'}; // Map sorted index to color
        
        names.forEach((name, index) => {
            const categoryIndex = playerToCategory[name];
            const sortedIndex = sortedIndices.indexOf(categoryIndex);
            const categoryName = selectedNames[sortedIndices.indexOf(categoryIndex)];
            const categoryColor = colorMap[sortedIndex];
            
            players.push({
                name: name,
                order: index + 1, // Order of input (will be shuffled later)
                categoryIndex: categoryIndex,
                categoryName: categoryName,
                categoryColor: categoryColor,
                score: 0
            });
        });
        
        // Shuffle player order (but keep their categories and colors)
        shuffleArray(players);
        // Update order numbers after shuffling
        players.forEach((player, index) => {
            player.order = index + 1;
        });
        
        // First player is now the first in shuffled array
        currentPlayerIndex = 0;
        currentRound = 1;
        
        // Clear old game state from localStorage completely
        localStorage.clear();
        
        // Clear used and answered buttons sets
        usedButtons.clear();
        answeredButtons.clear();
        silverToGoldButtons.clear();
        localStorage.removeItem('silverToGoldButtons');
        
        // Clear button mapping
        buttonToQuestionMap = [];
        
        // Save to localStorage
        localStorage.setItem('categorySelection', JSON.stringify({
            categories: selectedCategories,
            categoryNames: selectedCategoryNames,
            playerNames: playerNames
        }));
        
        modal.classList.add('hidden');
        initializeGame();
        showPlayerCategoriesModal();
    };
    
    // Initial update to set correct state
    updateStartButton();
    
    // Also call on window load to ensure everything is ready
    window.addEventListener('load', updateStartButton);
}

function initializeGame() {
    // Check if categories and additionalQuestions are available
    if (typeof categories === 'undefined' || !categories || categories.length === 0) {
        console.error('Categories not loaded');
        return;
    }
    
    // if (typeof additionalQuestions === 'undefined' || !additionalQuestions) {
    //     console.error('Additional questions not loaded');
    //     return;
    // }
    
    // Determine which categories are not selected (silver)
    const allCategoryIndices = [0, 1, 2, 3, 4, 5];
    const unselectedCategories = allCategoryIndices.filter(idx => !selectedCategories.includes(idx));
    
    if (unselectedCategories.length === 0) {
        console.error('Could not determine unselected categories');
        return;
    }
    
    // Build questions array in order: selected categories (12 each) + unselected (12) + additional (6)
    allQuestions = [];
    
    // Create mapping: color -> player index
    // playerNames[0] gets red, playerNames[1] gets green, playerNames[2] gets blue
    const colorToPlayerIndex = {};
    playerNames.forEach((playerName, index) => {
        const playerCategory = playerCategoryMap[playerName];
        const sortedIndex = selectedCategories.indexOf(playerCategory);
        if (sortedIndex === 0) colorToPlayerIndex['red'] = index;
        else if (sortedIndex === 1) colorToPlayerIndex['green'] = index;
        else if (sortedIndex === 2) colorToPlayerIndex['blue'] = index;
    });
    
    // Add questions from selected categories (red, green, blue - 12 each)
    // In order: first player's category (red), second player's category (green), third player's category (blue)
    selectedCategories.forEach((catIndex, sortedIndex) => {
        if (categories[catIndex] && categories[catIndex].questions) {
            categories[catIndex].questions.forEach(q => {
                allQuestions.push(q);
            });
        } else {
            console.error('Category not found at index', catIndex);
        }
    });
    
    // Add questions from first unselected category (silver - 12 total)
    // Use only first unselected category for silver buttons
    if (unselectedCategories.length > 0) {
        const firstUnselectedIndex = unselectedCategories[0];
        if (categories[firstUnselectedIndex] && categories[firstUnselectedIndex].questions) {
            categories[firstUnselectedIndex].questions.forEach(q => {
                allQuestions.push(q);
            });
        } else {
            console.error('Unselected category not found at index', firstUnselectedIndex);
        }
    }
    
    // // Add additional questions (gold - 6)
    // additionalQuestions.forEach(q => {
    //     allQuestions.push(q);
    // });
    
    console.log('Initialized game with', allQuestions.length, 'questions');
    
    // If button mapping doesn't exist or has wrong length, create and shuffle it
    if (buttonToQuestionMap.length === 0 || buttonToQuestionMap.length !== 72) {
        console.log('Creating new button mapping (current length:', buttonToQuestionMap.length, ')');
        // Clear silverToGoldButtons when creating new mapping
        silverToGoldButtons.clear();
        // Build button mapping array with colors and question indices
        // Total: 72 buttons = 12 per selected category + 12 for unselected + 6 gold + additional to reach 72
        const buttonMapping = [];
        let questionIndex = 0;
        
        // Color map for selected categories
        const colorMap = ['red', 'green', 'blue', 'purple', 'orange'];
        
        // Add buttons for each selected category (12 each)
        selectedCategories.forEach((catIndex, sortedIndex) => {
            const color = colorMap[sortedIndex];
            for (let i = 0; i < 12; i++) {
                buttonMapping.push({ color: color, questionIndex: questionIndex++ });
            }
        });
        
        // Silver buttons (unselected categories) - 12 total
        const allCategoryIndices = [0, 1, 2, 3, 4, 5];
        const unselectedCategories = allCategoryIndices.filter(idx => !selectedCategories.includes(idx));
        // Use questions from first unselected category for silver buttons (12 buttons)
        if (unselectedCategories.length > 0) {
            for (let i = 0; i < 12; i++) {
                buttonMapping.push({ color: 'silver', questionIndex: questionIndex++ });
            }
        }
        
        // // Gold buttons (additional questions) - 6
        // for (let i = 0; i < 6; i++) {
        //     buttonMapping.push({ color: 'gold', questionIndex: questionIndex++ });
        // }
        
        // Fill remaining buttons to reach 72 by cycling through all questions
        const totalButtonsNeeded = 72;
        const currentCount = buttonMapping.length;
        if (currentCount < totalButtonsNeeded) {
            const remaining = totalButtonsNeeded - currentCount;
            // Cycle through questions, repeating them
            for (let i = 0; i < remaining; i++) {
                const cycleIndex = i % allQuestions.length;
                // Use the same question index, but determine color based on original question position
                let color = 'silver'; // default
                if (cycleIndex < selectedCategories.length * 12) {
                    const categoryIndex = Math.floor(cycleIndex / 12);
                    if (categoryIndex < colorMap.length) {
                        color = colorMap[categoryIndex];
                    }
                } else if (cycleIndex < selectedCategories.length * 12 + 12) {
                    color = 'silver';
                } else {
                    color = 'gold';
                }
                buttonMapping.push({ color: color, questionIndex: cycleIndex });
            }
        }
        
        // Shuffle the button mapping to mix colors
        shuffleArray(buttonMapping);
        
        // Extract colors and create mapping
        buttonColors = buttonMapping.map(item => item.color);
        buttonToQuestionMap = buttonMapping.map(item => item.questionIndex);
        
        // After shuffle, find all silver buttons and randomly select 3 to be gold
        // (they keep silver color on table, but show as gold in question window)
        // Only create if not already loaded from localStorage
        if (silverToGoldButtons.size === 0) {
            const silverButtonNumbers = [];
            for (let i = 0; i < buttonColors.length; i++) {
                if (buttonColors[i] === 'silver') {
                    silverButtonNumbers.push(i + 1); // Button numbers are 1-based
                }
            }
            
            // Randomly select 3 silver buttons to be gold
            if (silverButtonNumbers.length >= 3) {
                const shuffled = [...silverButtonNumbers].sort(() => Math.random() - 0.5);
                for (let i = 0; i < 3; i++) {
                    silverToGoldButtons.add(shuffled[i]);
                }
                console.log('Selected 3 silver buttons to be gold (display only):', Array.from(silverToGoldButtons));
                // Save to localStorage
                localStorage.setItem('silverToGoldButtons', JSON.stringify(Array.from(silverToGoldButtons)));
            }
        } else {
            console.log('Using existing silverToGoldButtons from localStorage:', Array.from(silverToGoldButtons));
        }
        
        // Save mapping to localStorage for consistency
        localStorage.setItem('buttonMapping', JSON.stringify(buttonToQuestionMap));
        localStorage.setItem('silverToGoldButtons', JSON.stringify(Array.from(silverToGoldButtons)));
    } else {
        // Rebuild buttonColors from existing mapping
        buttonColors = [];
        const colorMap = ['red', 'green', 'blue', 'purple', 'orange'];
        const numSelected = selectedCategories.length;
        const numUnselected = 6 - numSelected;
        const questionsPerCategory = 12;
        
        for (let i = 0; i < 72; i++) {
            const questionIndex = buttonToQuestionMap[i];
            if (questionIndex === undefined) {
                // If question index is undefined, cycle through
                const cycleIndex = i % allQuestions.length;
                if (cycleIndex < numSelected * questionsPerCategory) {
                    const categoryIndex = Math.floor(cycleIndex / questionsPerCategory);
                    buttonColors.push(colorMap[categoryIndex]);
                } else if (cycleIndex < numSelected * questionsPerCategory + 12) {
                    buttonColors.push('silver');
                } else {
                    buttonColors.push('gold');
                }
            } else {
                // Determine color based on question index
                if (questionIndex < numSelected * questionsPerCategory) {
                    // Player category
                    const categoryIndex = Math.floor(questionIndex / questionsPerCategory);
                    buttonColors.push(colorMap[categoryIndex]);
                } else if (questionIndex < numSelected * questionsPerCategory + 12) {
                    // Unselected category
                    buttonColors.push('silver');
                } else {
                    // Additional questions
                    buttonColors.push('gold');
                }
            }
        }
    }
    
    // Create button to category mapping
    createButtonCategoryMapping();
    
    createButtonTable();
}

// Create mapping from button number to category info
function createButtonCategoryMapping() {
    buttonToCategoryMap = {};
    
    if (!buttonColors || buttonColors.length === 0) {
        console.error('buttonColors not initialized');
        return;
    }
    
    if (!buttonToQuestionMap || buttonToQuestionMap.length === 0) {
        console.error('buttonToQuestionMap not initialized');
        return;
    }
    
    for (let i = 1; i <= 72; i++) {
        const color = buttonColors[i - 1];
        if (!color) {
            console.error('Color not found for button', i);
            continue;
        }
        
        let categoryInfo = {
            color: color,
            categoryName: '',
            categoryType: ''
        };
        
        const colorMap = ['red', 'green', 'blue', 'purple', 'orange'];
        
        if (colorMap.includes(color)) {
            // Player category
            const player = players.find(p => p.categoryColor === color);
            categoryInfo.categoryName = player?.categoryName || `${color} категория`;
            categoryInfo.categoryType = 'player';
        } else if (color === 'silver') {
            // Check if this silver button is actually a gold one (3 out of 12)
            if (silverToGoldButtons.has(i)) {
                // This is a gold question, but shows as silver on table
                categoryInfo.categoryName = 'Дополнительные вопросы';
                categoryInfo.categoryType = 'gold';
                categoryInfo.color = 'gold'; // Show gold color in question window
            } else {
                // Regular silver question
                categoryInfo.categoryName = 'Дополнительные вопросы';
                categoryInfo.categoryType = 'silver';
                categoryInfo.color = 'silver';
            }
        } else if (color === 'gold') {
            categoryInfo.categoryName = 'Дополнительные вопросы';
            categoryInfo.categoryType = 'gold';
        }
        
        buttonToCategoryMap[i] = categoryInfo;
    }
    
    console.log('Button category mapping created:', Object.keys(buttonToCategoryMap).length, 'buttons');
}

// Show player categories modal
function showPlayerCategoriesModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'playerCategoriesModal';
    
    const playersTable = players.map(player => `
        <tr class="player-row player-${player.categoryColor}">
            <td>${player.order}</td>
            <td>${player.name}</td>
            <td>${player.categoryName}</td>
            <td><span class="color-indicator ${player.categoryColor}"></span></td>
            <td>${player.score}</td>
        </tr>
    `).join('');
    
    modal.innerHTML = `
        <div class="modal-content categories-modal">
            <h2>Категории игроков</h2>
            <table class="players-table">
                <thead>
                    <tr>
                        <th>Порядок</th>
                        <th>Имя игрока</th>
                        <th>Категория</th>
                        <th>Цвет</th>
                        <th>Баллы</th>
                    </tr>
                </thead>
                <tbody>
                    ${playersTable}
                </tbody>
            </table>
            <button class="start-button" onclick="document.getElementById('playerCategoriesModal').remove(); startPreviewMode();">ОК</button>
        </div>
    `;
    document.body.appendChild(modal);
}

// Start 30-second preview mode
function startPreviewMode() {
    isPreviewMode = true;
    // ToDo: make it 30 seconds
    let timeLeft = 30;
    
    // Create timer overlay (floating, not covering table)
    const timerOverlay = document.createElement('div');
    timerOverlay.id = 'timerOverlay';
    timerOverlay.className = 'timer-overlay-floating';
    timerOverlay.innerHTML = `
        <div class="timer-content-floating">
            <h2>Изучите таблицу</h2>
            <div class="timer-display">${timeLeft}</div>
            <p>Раунд: <strong>${currentRound} / 12</strong></p>
        </div>
    `;
    document.body.appendChild(timerOverlay);
    
    // Update timer every second
    previewTimer = setInterval(() => {
        timeLeft--;
        const timerDisplay = timerOverlay.querySelector('.timer-display');
        if (timerDisplay) {
            timerDisplay.textContent = timeLeft;
        }
        
        if (timeLeft <= 0) {
            clearInterval(previewTimer);
            timerOverlay.remove();
            isPreviewMode = false;
            // Make all buttons grey
            makeAllButtonsGrey();
            // Show current player info
            showCurrentPlayerInfo();
        }
    }, 1000);
}

// Make all buttons grey after preview (only unused buttons)
function makeAllButtonsGrey() {
    console.log('makeAllButtonsGrey called');
    for (let i = 1; i <= 72; i++) {
        const button = document.getElementById(`button-${i}`);
        if (button && !usedButtons.has(i) && !answeredButtons.has(i)) {
            // Only change color, don't disable
            button.className = 'game-button button-grey';
            // Ensure it's still clickable
            if (!button.disabled) {
                button.onclick = () => handleButtonClick(i);
            }
        }
    }
    console.log('makeAllButtonsGrey completed. Used buttons:', Array.from(usedButtons));
}

// Show current player info
function showCurrentPlayerInfo() {
    const container = document.querySelector('.container');
    let infoBar = document.getElementById('gameInfoBar');
    
    if (!infoBar) {
        infoBar = document.createElement('div');
        infoBar.id = 'gameInfoBar';
        infoBar.className = 'game-info-bar';
        container.insertBefore(infoBar, container.querySelector('h1').nextSibling);
    }
    
    const currentPlayer = players[currentPlayerIndex];
    infoBar.innerHTML = `
        <div class="info-item">Раунд: <strong>${currentRound} / 12</strong></div>
        <div class="info-item">Ходит: <strong>${currentPlayer.name}</strong></div>
    `;
}

function createButtonTable() {
    const table = document.getElementById('buttonsTable');
    table.innerHTML = ''; // Clear existing table
    const rows = 8;
    const cols = 9;
    let buttonNumber = 1;

    for (let i = 0; i < rows; i++) {
        const row = document.createElement('tr');
        for (let j = 0; j < cols; j++) {
            const cell = document.createElement('td');
            const button = document.createElement('button');
            
            button.textContent = buttonNumber;
            const buttonColor = buttonColors[buttonNumber - 1];
            button.className = `game-button button-${buttonColor}`;
            button.id = `button-${buttonNumber}`;
            
            // Check if button was already used or answered
            const isUsed = usedButtons.has(buttonNumber);
            const isAnswered = answeredButtons.has(buttonNumber);
            
            if (isAnswered || localStorage.getItem(`button-${buttonNumber}-answered`) === 'true') {
                button.disabled = true;
                // Keep original color with pale version
                button.className = `game-button button-${buttonColor} disabled-button button-${buttonColor}-pale`;
                answeredButtons.add(buttonNumber);
                usedButtons.add(buttonNumber);
            } else if (isUsed) {
                button.disabled = true;
                // Keep original color with pale version
                button.className = `game-button button-${buttonColor} disabled-button button-${buttonColor}-pale`;
            } else {
                button.disabled = false;
                button.onclick = () => handleButtonClick(buttonNumber);
            }
            
            cell.appendChild(button);
            row.appendChild(cell);
            buttonNumber++;
        }
        table.appendChild(row);
    }
}

function handleButtonClick(buttonNumber) {
    console.log('Button clicked:', buttonNumber);
    
    // Don't allow clicking during preview
    if (isPreviewMode) {
        console.log('Preview mode active, ignoring click');
        return;
    }
    
    // Don't allow clicking if already used or answered
    if (answeredButtons.has(buttonNumber) || usedButtons.has(buttonNumber)) {
        console.log('Button already used or answered', {
            answered: answeredButtons.has(buttonNumber),
            used: usedButtons.has(buttonNumber)
        });
        return;
    }
    
    // Check if button is disabled
    const button = document.getElementById(`button-${buttonNumber}`);
    if (button && button.disabled) {
        console.log('Button is disabled');
        return;
    }
    
    // Store current question number and button info
    currentQuestionNumber = buttonNumber;
    currentButtonColor = buttonColors[buttonNumber - 1];
    currentButtonCategory = buttonToCategoryMap[buttonNumber];
    
    console.log('Button info:', {
        number: buttonNumber,
        color: currentButtonColor,
        category: currentButtonCategory
    });
    
    // Check if category info exists
    if (!currentButtonCategory) {
        console.error('Category info not found for button', buttonNumber, 'buttonToCategoryMap:', buttonToCategoryMap);
        // Create default category info
        currentButtonCategory = {
            color: currentButtonColor || 'grey',
            categoryName: 'Неизвестная категория',
            categoryType: 'unknown'
        };
    }
    
    // Show category info at the top (don't block if it fails)
    try {
        if (currentButtonCategory) {
            showCategoryInfo(currentButtonCategory);
        }
    } catch (e) {
        console.error('Error showing category info:', e);
    }
    
    // Don't mark as used yet - only mark after question is answered
    // This allows clicking other buttons if user closes question page
    
    // Show question page (this is the main action)
    console.log('Calling showQuestionPage for button', buttonNumber);
    showQuestionPage(buttonNumber);
}

// Show category info at the top of question page
function showCategoryInfo(categoryInfo) {
    if (!categoryInfo) {
        console.error('Category info is null or undefined');
        return;
    }
    
    const questionPage = document.getElementById('questionPage');
    if (!questionPage) {
        console.error('Question page not found');
        return;
    }
    
    // Find or create category bar inside question page
    let categoryBar = document.getElementById('categoryInfoBar');
    
    if (!categoryBar) {
        categoryBar = document.createElement('div');
        categoryBar.id = 'categoryInfoBar';
        categoryBar.className = 'category-info-bar';
        // Insert at the top of question container
        const questionContainer = questionPage.querySelector('.question-container');
        if (questionContainer) {
            questionContainer.insertBefore(categoryBar, questionContainer.firstChild);
        } else {
            questionPage.insertBefore(categoryBar, questionPage.firstChild);
        }
    }
    
    categoryBar.className = `category-info-bar category-${categoryInfo.color || 'grey'}`;
    // Don't show "Категория:" label for silver/gold categories
    const showLabel = categoryInfo.categoryType !== 'silver' && categoryInfo.categoryType !== 'gold';
    categoryBar.innerHTML = `
        <div class="category-info-content">
            ${showLabel ? '<span class="category-label">Категория:</span>' : ''}
            <span class="category-name-display">${categoryInfo.categoryName || 'Неизвестная категория'}</span>
        </div>
    `;
}

function showQuestionPage(buttonNumber) {
    console.log('showQuestionPage called for button', buttonNumber);
    
    const questionPage = document.getElementById('questionPage');
    const questionNumberSpan = document.getElementById('questionNumber');
    const questionText = document.getElementById('questionText');
    const hintsContainer = document.getElementById('hintsContainer');
    const pointsValue = document.getElementById('pointsValue');
    const hintButton = document.getElementById('hintButton');
    
    console.log('Question page elements:', {
        questionPage: !!questionPage,
        questionNumberSpan: !!questionNumberSpan,
        questionText: !!questionText,
        hintsContainer: !!hintsContainer,
        pointsValue: !!pointsValue,
        hintButton: !!hintButton
    });
    
    if (!questionPage) {
        console.error('Question page element not found!');
        alert('Ошибка: страница вопроса не найдена. Пожалуйста, перезагрузите страницу.');
        return;
    }
    
    if (!questionNumberSpan || !questionText) {
        console.error('Question page child elements not found');
        alert('Ошибка: элементы страницы вопроса не найдены. Пожалуйста, перезагрузите страницу.');
        return;
    }
    
    // Reset for new question
    currentPoints = 5;
    hintsShown = 0;
    
    // Check if allQuestions and buttonToQuestionMap are populated
    if (allQuestions.length === 0 || buttonToQuestionMap.length === 0) {
        console.error('Questions not initialized. allQuestions:', allQuestions.length, 'buttonToQuestionMap:', buttonToQuestionMap.length);
        // Try to reinitialize
        if (selectedCategories && selectedCategories.length > 0) {
            initializeGame();
        } else {
            alert('Игра не инициализирована. Пожалуйста, перезагрузите страницу.');
            return;
        }
    }
    
    // Get question index from mapping
    let questionIndex = buttonToQuestionMap[buttonNumber - 1];
    
    if (questionIndex === undefined || questionIndex === null) {
        console.error('Invalid question index for button', buttonNumber, 'mapping:', buttonToQuestionMap);
        questionText.textContent = `Ошибка: вопрос не найден для кнопки ${buttonNumber}`;
        questionNumberSpan.textContent = buttonNumber;
        if (pointsValue) pointsValue.textContent = currentPoints;
        if (hintsContainer) hintsContainer.innerHTML = '';
        if (hintButton) {
            hintButton.disabled = true;
        }
        questionPage.classList.remove('hidden');
        return;
    }
    
    // Ensure questionIndex is within bounds (cycle if needed)
    if (allQuestions.length > 0 && questionIndex >= allQuestions.length) {
        questionIndex = questionIndex % allQuestions.length;
        console.log('Question index out of bounds, cycling to', questionIndex);
    }
    
    const questionData = allQuestions[questionIndex];
    
    console.log('Question data:', questionData, 'at index', questionIndex, 'allQuestions length:', allQuestions.length);
    
    if (!questionData) {
        console.error('Question data not found at index', questionIndex, 'allQuestions length:', allQuestions.length);
        questionText.textContent = `Ошибка: данные вопроса не найдены`;
        questionNumberSpan.textContent = buttonNumber;
        if (pointsValue) pointsValue.textContent = currentPoints;
        if (hintsContainer) hintsContainer.innerHTML = '';
        if (hintButton) {
            hintButton.disabled = true;
        }
        questionPage.classList.remove('hidden');
        return;
    }
    
    // Check if questionData is an object with question property or just a string
    let question = '';
    if (typeof questionData === 'string') {
        question = questionData;
    } else if (questionData.question) {
        question = questionData.question;
    } else {
        question = `Question ${buttonNumber}`;
    }
    
    console.log('Displaying question:', question);
    
    questionNumberSpan.textContent = buttonNumber;
    questionText.textContent = question;
    if (pointsValue) pointsValue.textContent = currentPoints;
    
    currentPoints = calculatePoints(currentButtonColor, currentButtonCategory.categoryType);

    // // ToDo: fix according to the func
    // Check if this is a gold question (from silver buttons)
    const isGoldQuestion = silverToGoldButtons.has(buttonNumber);
    
    // // Set initial points: 6 for gold questions, 5 for others
    // if (isGoldQuestion) {
    //     currentPoints = 6;
    // } else {
    //     // ToDo: fix according to the func
    //     currentPoints = 5;
    // }
    if (pointsValue) pointsValue.textContent = currentPoints;
    
    // Clear hints
    if (hintsContainer) hintsContainer.innerHTML = '';
    
    // Reset buttons state
    const wrongButtonReset = document.getElementById('wrongButton');
    const rightButtonReset = document.getElementById('rightButton');
    const hintButtonReset = document.getElementById('hintButton');
    const hintsContainerReset = document.getElementById('hintsContainer');
    
    if (wrongButtonReset) {
        wrongButtonReset.disabled = false;
        wrongButtonReset.textContent = 'Сдаюсь';
        wrongButtonReset.style.display = 'block';
    }
    if (rightButtonReset) {
        rightButtonReset.disabled = false;
        rightButtonReset.textContent = 'Верный ответ';
        rightButtonReset.style.display = 'block';
    }
    if (hintButtonReset) {
        // Gold questions have no hints - hide the button
        if (isGoldQuestion) {
            hintButtonReset.style.display = 'none';
            hintButtonReset.disabled = true;
        } else {
            hintButtonReset.style.display = 'block';
            hintButtonReset.disabled = false;
            hintButtonReset.textContent = 'Взять подсказку';
        }
    }
    if (hintsContainerReset) {
        // Hide hints container for gold questions
        if (isGoldQuestion) {
            hintsContainerReset.style.display = 'none';
        } else {
            hintsContainerReset.style.display = 'block';
        }
    }
    
    // Show question page
    questionPage.classList.remove('hidden');
    console.log('Question page shown for button', buttonNumber);
}

function disableButton(buttonNumber) {
    console.log('=== disableButton called for button', buttonNumber, '===');
    const button = document.getElementById(`button-${buttonNumber}`);
    if (!button) {
        console.error('CRITICAL: Button element not found for', buttonNumber);
        return;
    }
    
    console.log('Button', buttonNumber, 'BEFORE disable - disabled:', button.disabled, 'onclick:', !!button.onclick, 'className:', button.className);
    
    // Mark as used and answered FIRST
    answeredButtons.add(buttonNumber);
    usedButtons.add(buttonNumber);
    localStorage.setItem(`button-${buttonNumber}-answered`, 'true');
    
    console.log('Button', buttonNumber, 'added to usedButtons and answeredButtons');
    console.log('usedButtons now contains:', Array.from(usedButtons).sort((a, b) => a - b));
    console.log('answeredButtons now contains:', Array.from(answeredButtons).sort((a, b) => a - b));
    
    // Disable button
    button.disabled = true;
    
    // Keep original color but make it pale (non-clickable)
    const originalColor = buttonColors[buttonNumber - 1];
    if (originalColor) {
        const expectedClassName = `game-button button-${originalColor} disabled-button button-${originalColor}-pale`;
        button.className = expectedClassName;
        console.log('Button', buttonNumber, 'className set to:', expectedClassName);
    }
    
    // Remove onclick handler to prevent clicks
    button.onclick = null;
    
    console.log('Button', buttonNumber, 'AFTER disable - disabled:', button.disabled, 'onclick:', !!button.onclick, 'className:', button.className);
    
    // Multiple checks to ensure button stays disabled
    setTimeout(() => {
        const checkButton = document.getElementById(`button-${buttonNumber}`);
        if (checkButton) {
            if (!checkButton.disabled) {
                console.error('CRITICAL: Button', buttonNumber, 'was re-enabled after 50ms! Fixing...');
                checkButton.disabled = true;
                checkButton.onclick = null;
                if (originalColor) {
                    checkButton.className = `game-button button-${originalColor} disabled-button button-${originalColor}-pale`;
                }
            }
            if (checkButton.onclick) {
                console.warn('Button', buttonNumber, 'still has onclick handler after 50ms! Removing...');
                checkButton.onclick = null;
            }
        }
    }, 50);
    
    setTimeout(() => {
        const checkButton = document.getElementById(`button-${buttonNumber}`);
        if (checkButton && !checkButton.disabled) {
            console.error('CRITICAL: Button', buttonNumber, 'was re-enabled after 200ms! Fixing...');
            checkButton.disabled = true;
            checkButton.onclick = null;
            if (originalColor) {
                checkButton.className = `game-button button-${originalColor} disabled-button button-${originalColor}-pale`;
            }
        }
    }, 200);
    
    console.log('=== disableButton completed for button', buttonNumber, '===');
}

// Make button disabled but keep original color (used but not answered correctly)
function makeButtonDarkGrey(buttonNumber) {
    const button = document.getElementById(`button-${buttonNumber}`);
    if (button) {
        button.disabled = true;
        // Keep original color but make it pale (non-clickable)
        const originalColor = buttonColors[buttonNumber - 1];
        if (originalColor) {
            button.className = `game-button button-${originalColor} disabled-button button-${originalColor}-pale`;
        }
        usedButtons.add(buttonNumber);
        console.log('Button', buttonNumber, 'disabled with pale color', originalColor);
    }
}

// Calculate base points based on category
function calculatePoints(buttonColor, categoryType) {
    const currentPlayer = players[currentPlayerIndex];
    
    if (categoryType === 'player') {
        // Check if it's player's own category
        if (buttonColor === currentPlayer.categoryColor) {
            return 5; // Own category
        } else {
            return 3; // Opponent's category
        }
    } else if (categoryType === 'gold') {
        return 6; // Gold category
    } else if (categoryType === 'silver') {
        return 4; // Silver category
    }
    
    return 10; // Default
}

// Move to next player/round
function nextTurn() {
    // Move to next player
    currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
    
    // If back to first player, move to next round
    if (currentPlayerIndex === 0) {
        currentRound++;
    }
    
    // Check if game is over
    if (currentRound > 12) {
        showWinnerModal();
        return;
    }
    
    // Update info bar
    showCurrentPlayerInfo();
}

function showHint() {
    if (currentQuestionNumber === null) {
        console.error('No current question number');
        return;
    }
    
    if (buttonToQuestionMap.length === 0 || allQuestions.length === 0) {
        console.error('Questions not initialized');
        return;
    }
    
    const questionIndex = buttonToQuestionMap[currentQuestionNumber - 1];
    
    if (questionIndex === undefined || questionIndex === null) {
        console.error('Invalid question index');
        return;
    }
    
    const questionData = allQuestions[questionIndex];
    if (!questionData || !questionData.hints || questionData.hints.length === 0) {
        console.error('No hints available for question', questionIndex);
        return;
    }
    
    // Check if we can show more hints
    if (hintsShown >= 3) return;
    
    // Show the next hint
    hintsShown++;
    const hintText = questionData.hints[hintsShown - 1];
    
    const hintsContainer = document.getElementById('hintsContainer');
    const hintElement = document.createElement('div');
    hintElement.className = 'hint-item';
    hintElement.textContent = `Подсказка ${hintsShown}: ${hintText}`;
    hintsContainer.appendChild(hintElement);
    
    // Reduce points by 1
    currentPoints = Math.max(0, currentPoints - 1);
    document.getElementById('pointsValue').textContent = currentPoints;
    
    // Disable hint button if all hints are shown
    const hintButton = document.getElementById('hintButton');
    if (hintsShown >= 3) {
        hintButton.disabled = true;
        hintButton.textContent = 'Подсказки закончились';
    } else {
        hintButton.textContent = `Взять подсказку (${3 - hintsShown} осталось)`;
    }
}

function rightButtonClickHandler() {
    if (currentQuestionNumber !== null && currentButtonCategory !== null) {
        console.log('Right button clicked, will disable button after showing answer', currentQuestionNumber);
        // Store question number and points before showing answer
        const questionNum = currentQuestionNumber;
        const buttonColor = currentButtonColor;
        const categoryType = currentButtonCategory.categoryType;
        
        // // Calculate points based on category and hints
        // const basePoints = calculatePoints(buttonColor, categoryType);

        // // For gold questions, base is 6, for others it's 5
        // const basePointsForCalculation = silverToGoldButtons.has(questionNum) ? 6 : 5;
        // const pointsEarned = Math.round(basePoints * currentPoints / basePointsForCalculation); // Adjust for hints
        const pointsEarned = currentPoints;
        
        // Set answerShown to true so background click can also block
        answerShown = true;
        
        // Store points to add later (after showing answer)
        // Don't update score yet, don't disable button yet - show answer first
        showAnswerAndPoints(pointsEarned, questionNum);
    }
};

function setupQuestionPage() {
    const questionPage = document.getElementById('questionPage');
    const wrongButton = document.getElementById('wrongButton');
    const rightButton = document.getElementById('rightButton');
    const hintButton = document.getElementById('hintButton');
    
    // Hint button - shows hints and reduces points
    hintButton.onclick = function() {
        showHint();
    };
    
    // Wrong button - shows answer, then points modal (0 points)
    wrongButton.onclick = function() {
        if (currentQuestionNumber !== null) {
            console.log('Wrong button clicked, disabling button', currentQuestionNumber);
            // Store question number and block button immediately
            const questionNum = currentQuestionNumber;
            // Mark as used and disable button immediately
            usedButtons.add(questionNum);
            makeButtonDarkGrey(questionNum);
            // Set answerShown to true so background click can also block
            answerShown = true;
            showAnswerAndPoints(0, questionNum);
        }
    };
    
    // Right button - shows answer, then points modal\
    rightButton.onclick = rightButtonClickHandler;
    
    // Close on background click
    questionPage.onclick = function(e) {
        // Only allow closing if clicking on the background (not on buttons or content)
        if (e.target === questionPage) {
            // If answer is already shown (button "сдаюсь" or "правильный ответ" was pressed)
            // then block the button when closing
            if (answerShown && currentQuestionNumber !== null) {
                const questionNum = currentQuestionNumber;
                // Mark as used and answered
                usedButtons.add(questionNum);
                answeredButtons.add(questionNum);
                disableButton(questionNum);
                
                // Note: Points should have been calculated when button was clicked
                // If closing after answer shown, we need to check if points were added
                // For now, if answerShown is true, button is already processed
            } else if (!answerShown) {
                // If answer is not shown yet, don't block button - just close
                // User can come back to this question
                // Don't mark as used, don't move to next turn
            }
            
            // Remove category info bar when closing
            const categoryBar = document.getElementById('categoryInfoBar');
            if (categoryBar) {
                categoryBar.remove();
            }
            questionPage.classList.add('hidden');
            
            // Only clear variables and move to next turn if answer was shown
            if (answerShown) {
                currentQuestionNumber = null;
                currentButtonColor = null;
                currentButtonCategory = null;
                answerShown = false;
                nextTurn();
            } else {
                // Just clear answerShown flag, keep question number for potential return
                answerShown = false;
            }
        }
    };
}

// Track if answer is shown (to prevent closing)
let answerShown = false;

// Show answer and then points modal
function showAnswerAndPoints(pointsEarned, questionNumParam) {
    // Use provided question number or current one
    const questionNum = questionNumParam !== undefined ? questionNumParam : currentQuestionNumber;
    
    console.log('showAnswerAndPoints called with questionNum:', questionNum, 'pointsEarned:', pointsEarned);
    
    // answerShown should already be set to true by the button handler
    // But ensure it's true here too
    answerShown = true;
    const questionPage = document.getElementById('questionPage');
    const questionText = document.getElementById('questionText');
    const hintsContainer = document.getElementById('hintsContainer');
    const wrongButton = document.getElementById('wrongButton');
    const rightButton = document.getElementById('rightButton');
    const hintButton = document.getElementById('hintButton');
    
    // Get answer
    const questionIndex = buttonToQuestionMap[questionNum - 1];
    const questionData = allQuestions[questionIndex];
    // For now, show a placeholder - you can add answer field to questions.js
    const answer = questionData?.answer || `Ответ на вопрос: ${questionData?.question || ''}`;
    
    // Replace question with answer
    questionText.innerHTML = `<strong>Ответ:</strong><br>${answer}`;
    
    // Hide hints container completely
    if (hintsContainer) {
        hintsContainer.style.display = 'none';
        hintsContainer.innerHTML = '';
    }
    
    // Hide hint button
    if (hintButton) {
        hintButton.style.display = 'none';
    }
    
    // Hide wrong button, show only right button as "Добавить баллы"
    if (wrongButton) {
        wrongButton.style.display = 'none';
    }
    if (rightButton) {
        rightButton.textContent = 'Добавить баллы';
        rightButton.disabled = false;
        rightButton.style.display = 'block';
        // Store questionNum and pointsEarned in closure to ensure they're available
        const storedQuestionNum = questionNum;
        const storedPointsEarned = pointsEarned;
        
        console.log('Setting up "Добавить баллы" button for questionNum:', storedQuestionNum, 'pointsEarned:', storedPointsEarned);
        
        // Remove any existing onclick handler first
        rightButton.onclick = null;
        
        rightButton.onclick = function() {
            console.log('=== Добавить баллы clicked ===');
            console.log('storedQuestionNum:', storedQuestionNum, 'storedPointsEarned:', storedPointsEarned);
            console.log('usedButtons before:', Array.from(usedButtons).sort((a, b) => a - b));
            console.log('answeredButtons before:', Array.from(answeredButtons).sort((a, b) => a - b));
            
            answerShown = false;
            questionPage.classList.add('hidden');
            // Remove category info bar
            const categoryBar = document.getElementById('categoryInfoBar');
            if (categoryBar) {
                categoryBar.remove();
            }
            
            // Now disable button and add points
            if (storedQuestionNum !== null && storedQuestionNum > 0) {
                // Mark as used and answered FIRST - this is critical!
                usedButtons.add(storedQuestionNum);
                answeredButtons.add(storedQuestionNum);
                console.log('Marked button', storedQuestionNum, 'as used and answered');
                console.log('usedButtons after add:', Array.from(usedButtons).sort((a, b) => a - b));
                console.log('answeredButtons after add:', Array.from(answeredButtons).sort((a, b) => a - b));
                
                // Get button element BEFORE calling disableButton
                const button = document.getElementById(`button-${storedQuestionNum}`);
                if (!button) {
                    console.error('CRITICAL: Button element not found for', storedQuestionNum);
                } else {
                    console.log('Button', storedQuestionNum, 'BEFORE disableButton - disabled:', button.disabled, 'onclick:', !!button.onclick);
                }
                
                // Disable button
                console.log('Calling disableButton for', storedQuestionNum);
                disableButton(storedQuestionNum);
                
                // Verify button is disabled immediately
                if (button) {
                    console.log('Button', storedQuestionNum, 'AFTER disableButton - disabled:', button.disabled, 'className:', button.className, 'onclick:', !!button.onclick);
                    
                    // Force disable if not already disabled
                    if (!button.disabled) {
                        console.error('CRITICAL: Button was not disabled! Forcing disable...');
                        button.disabled = true;
                        button.onclick = null;
                        const originalColor = buttonColors[storedQuestionNum - 1];
                        if (originalColor) {
                            button.className = `game-button button-${originalColor} disabled-button button-${originalColor}-pale`;
                        }
                    }
                    
                    // Multiple checks to ensure button stays disabled
                    setTimeout(() => {
                        const checkButton = document.getElementById(`button-${storedQuestionNum}`);
                        if (checkButton) {
                            if (!checkButton.disabled) {
                                console.error('CRITICAL: Button', storedQuestionNum, 'was re-enabled after 100ms! Fixing...');
                                checkButton.disabled = true;
                                checkButton.onclick = null;
                                const originalColor = buttonColors[storedQuestionNum - 1];
                                if (originalColor) {
                                    checkButton.className = `game-button button-${originalColor} disabled-button button-${originalColor}-pale`;
                                }
                            }
                            if (checkButton.onclick) {
                                console.warn('Button', storedQuestionNum, 'still has onclick after 100ms! Removing...');
                                checkButton.onclick = null;
                            }
                        }
                    }, 100);
                    
                    setTimeout(() => {
                        const checkButton = document.getElementById(`button-${storedQuestionNum}`);
                        if (checkButton && !checkButton.disabled) {
                            console.error('CRITICAL: Button', storedQuestionNum, 'was re-enabled after 500ms! Fixing...');
                            checkButton.disabled = true;
                            checkButton.onclick = null;
                            const originalColor = buttonColors[storedQuestionNum - 1];
                            if (originalColor) {
                                checkButton.className = `game-button button-${originalColor} disabled-button button-${originalColor}-pale`;
                            }
                        }
                    }, 500);
                } else {
                    console.error('CRITICAL: Button element not found for', storedQuestionNum);
                }
                
                // Update player score (only if points > 0, i.e., right answer)
                if (storedPointsEarned > 0) {
                    const currentPlayer = players[currentPlayerIndex];
                    currentPlayer.score += storedPointsEarned;
                    console.log('Added', storedPointsEarned, 'points to', currentPlayer.name, 'total:', currentPlayer.score);
                }
            } else {
                console.error('CRITICAL: Invalid storedQuestionNum:', storedQuestionNum);
            }
            
            // Clear question variables
            currentQuestionNumber = null;
            currentButtonColor = null;
            currentButtonCategory = null;
            
            console.log('Calling showPointsModal with points:', storedPointsEarned);
            showPointsModal(storedPointsEarned);

            rightButton.onclick = rightButtonClickHandler;
        };
        
        console.log('"Добавить баллы" button onclick handler set');
    }
}

// Show points modal
function showPointsModal(pointsEarned) {
    lastPointsEarned = pointsEarned;
    const currentPlayer = players[currentPlayerIndex];
    
    const pointsModal = document.createElement('div');
    pointsModal.className = 'modal';
    pointsModal.id = 'pointsModal';
    pointsModal.innerHTML = `
        <div class="modal-content points-modal">
            <h2>Баллы начислены</h2>
            <div class="points-content">
                <p class="points-text">Игроку <strong>${currentPlayer.name}</strong></p>
                <p class="points-amount">+${pointsEarned} баллов</p>
            </div>
            <button class="start-button" onclick="document.getElementById('pointsModal').remove(); handleAfterPoints();">ОК</button>
        </div>
    `;
    document.body.appendChild(pointsModal);
}

// Handle after points modal (global variable to store points)
let lastPointsEarned = 0;

// Handle after points modal
function handleAfterPoints() {
    console.log('=== handleAfterPoints called ===');
    console.log('lastPointsEarned:', lastPointsEarned);
    console.log('Current usedButtons before:', Array.from(usedButtons).sort((a, b) => a - b));
    console.log('Current answeredButtons before:', Array.from(answeredButtons).sort((a, b) => a - b));
    
    // Button should already be colored by disableButton or makeButtonDarkGrey
    // Just ensure it's properly marked
    // Note: currentQuestionNumber might be null here if it was already cleared
    
    // Remove category info bar
    const categoryBar = document.getElementById('categoryInfoBar');
    if (categoryBar) {
        categoryBar.remove();
    }
    
    // Clear question-related variables
    const processedButtonNumber = currentQuestionNumber;
    currentQuestionNumber = null;
    currentButtonColor = null;
    currentButtonCategory = null;
    answerShown = false;
    
    // Move to next turn
    nextTurn();
    
    // Verify that buttons are in correct state
    console.log('After nextTurn, usedButtons:', Array.from(usedButtons).sort((a, b) => a - b));
    console.log('After nextTurn, answeredButtons:', Array.from(answeredButtons).sort((a, b) => a - b));
    
    // Check all buttons to ensure only used ones are disabled
    // Also restore colors for unused buttons that might have been changed
    // IMPORTANT: Keep unused buttons grey (as per makeAllButtonsGrey), only used ones should have original colors
    console.log('Checking all 72 buttons in handleAfterPoints...');
    for (let i = 1; i <= 72; i++) {
        const button = document.getElementById(`button-${i}`);
        if (button) {
            const shouldBeDisabled = usedButtons.has(i) || answeredButtons.has(i);
            const originalColor = buttonColors[i - 1];
            
            if (shouldBeDisabled) {
                // Should be disabled - ALWAYS ensure it's disabled and onclick is removed
                // Don't check current state, just force it to be correct
                const wasDisabled = button.disabled;
                const hadOnclick = !!button.onclick;
                
                button.disabled = true;
                button.onclick = null;
                
                if (originalColor) {
                    const expectedClassName = `game-button button-${originalColor} disabled-button button-${originalColor}-pale`;
                    if (button.className !== expectedClassName) {
                        console.log(`Button ${i}: Fixing className from "${button.className}" to "${expectedClassName}"`);
                        button.className = expectedClassName;
                    }
                }
                
                if (!wasDisabled || hadOnclick) {
                    console.log(`Button ${i}: Fixed disabled state (was disabled: ${wasDisabled}, had onclick: ${hadOnclick})`);
                }
            } else {
                // Should be enabled - keep grey color (as per makeAllButtonsGrey), restore onclick
                // Only change if currently disabled
                if (button.disabled) {
                    button.disabled = false;
                    button.className = 'game-button button-grey';
                    button.onclick = () => handleButtonClick(i);
                    console.log(`Button ${i}: Re-enabled (should not be disabled)`);
                }
            }
        } else {
            console.error(`Button ${i} element not found!`);
        }
    }
    
    console.log('Button states verified and corrected');
    
    // Final verification: double-check all disabled buttons are still disabled
    for (let i = 1; i <= 72; i++) {
        if (usedButtons.has(i) || answeredButtons.has(i)) {
            const button = document.getElementById(`button-${i}`);
            if (button && !button.disabled) {
                console.error('CRITICAL: Button', i, 'should be disabled but is not! Fixing immediately...');
                button.disabled = true;
                button.onclick = null;
                const originalColor = buttonColors[i - 1];
                if (originalColor) {
                    button.className = `game-button button-${originalColor} disabled-button button-${originalColor}-pale`;
                }
            }
            if (button && button.onclick) {
                console.warn('Button', i, 'should not have onclick handler! Removing...');
                button.onclick = null;
            }
        }
    }
}

// Show winner modal after 12 rounds
function showWinnerModal() {
    // Sort players by score
    const sortedPlayers = [...players].sort((a, b) => b.score - a.score);
    
    // Determine places (handle ties)
    let currentPlace = 1;
    const playersWithPlaces = [];
    
    sortedPlayers.forEach((player, index) => {
        if (index > 0 && player.score < sortedPlayers[index - 1].score) {
            currentPlace = index + 1;
        }
        playersWithPlaces.push({...player, place: currentPlace});
    });
    
    // Create winner modal
    const winnerModal = document.createElement('div');
    winnerModal.className = 'modal';
    winnerModal.id = 'winnerModal';
    
    const playersTable = playersWithPlaces.map(player => {
        let medal = '';
        if (player.place === 1) medal = '🥇';
        else if (player.place === 2) medal = '🥈';
        else if (player.place === 3) medal = '🥉';
        
        return `
            <tr class="final-player-row">
                <td>${medal} ${player.place} место</td>
                <td>${player.name}</td>
                <td>${player.score} баллов</td>
            </tr>
        `;
    }).join('');
    
    winnerModal.innerHTML = `
        <div class="modal-content winner-modal">
            <h2>🎉 Игра завершена! 🎉</h2>
            <div class="winner-content">
                <div class="final-scores">
                    <h3>Турнирная таблица:</h3>
                    <table class="final-table">
                        <thead>
                            <tr>
                                <th>Место</th>
                                <th>Игрок</th>
                                <th>Баллы</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${playersTable}
                        </tbody>
                    </table>
                </div>
                <button class="start-button" onclick="location.reload()">Новая игра</button>
            </div>
        </div>
    `;
    document.body.appendChild(winnerModal);
}
