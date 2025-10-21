#!/usr/bin/env node

/**
 * ReachInbox Onebox System Test Script
 * 
 * This script helps test the system functionality step by step
 */

const axios = require('axios');
const readline = require('readline');

const BASE_URL = 'http://localhost:3000';
const API_BASE = `${BASE_URL}/api`;

// Create readline interface for user input
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Helper function to prompt user
function askQuestion(question) {
  return new Promise((resolve) => {
    rl.question(question, resolve);
  });
}

// Test functions
async function testHealthCheck() {
  console.log('\nTesting Health Check...');
  try {
    const response = await axios.get(`${BASE_URL}/health`);
    console.log('Health check passed:', response.data);
    return true;
  } catch (error) {
    console.log('Health check failed:', error.message);
    return false;
  }
}

async function testStatsEndpoint() {
  console.log('\nTesting Stats Endpoint...');
  try {
    const response = await axios.get(`${API_BASE}/stats`);
    console.log('Stats endpoint working:', response.data);
    return true;
  } catch (error) {
    console.log('Stats endpoint failed:', error.message);
    return false;
  }
}

async function testAccountsEndpoint() {
  console.log('\nTesting Accounts Endpoint...');
  try {
    const response = await axios.get(`${API_BASE}/accounts`);
    console.log('Accounts endpoint working:', response.data);
    return true;
  } catch (error) {
    console.log('Accounts endpoint failed:', error.message);
    return false;
  }
}

async function testEmailsEndpoint() {
  console.log('\nTesting Emails Endpoint...');
  try {
    const response = await axios.get(`${API_BASE}/emails?limit=5`);
    console.log('Emails endpoint working:', {
      total: response.data.total,
      emails: response.data.emails.length,
      page: response.data.page
    });
    return true;
  } catch (error) {
    console.log('Emails endpoint failed:', error.message);
    return false;
  }
}

async function testSearchEndpoint() {
  console.log('\nTesting Search Endpoint...');
  try {
    const response = await axios.get(`${API_BASE}/emails/search?q=test&limit=5`);
    console.log('Search endpoint working:', {
      total: response.data.total,
      emails: response.data.emails.length
    });
    return true;
  } catch (error) {
    console.log('Search endpoint failed:', error.message);
    return false;
  }
}

async function testWebInterface() {
  console.log('\nTesting Web Interface...');
  try {
    const response = await axios.get(`${BASE_URL}/`);
    if (response.data.message) {
      console.log('Web interface accessible:', response.data.message);
      return true;
    }
    return false;
  } catch (error) {
    console.log('Web interface failed:', error.message);
    return false;
  }
}

async function runAllTests() {
  console.log('Starting ReachInbox Onebox System Tests\n');
  
  const tests = [
    { name: 'Health Check', fn: testHealthCheck },
    { name: 'Stats Endpoint', fn: testStatsEndpoint },
    { name: 'Accounts Endpoint', fn: testAccountsEndpoint },
    { name: 'Emails Endpoint', fn: testEmailsEndpoint },
    { name: 'Search Endpoint', fn: testSearchEndpoint },
    { name: 'Web Interface', fn: testWebInterface }
  ];
  
  let passed = 0;
  let total = tests.length;
  
  for (const test of tests) {
    const result = await test.fn();
    if (result) passed++;
  }
  
  console.log(`\nTest Results: ${passed}/${total} tests passed`);
  
  if (passed === total) {
    console.log('All tests passed! System is working correctly.');
  } else {
    console.log('Some tests failed. Check the logs above for details.');
  }
  
  return passed === total;
}

async function interactiveTest() {
  console.log('\nInteractive Testing Mode\n');
  
  while (true) {
    console.log('Available tests:');
    console.log('1. Health Check');
    console.log('2. Stats');
    console.log('3. Accounts');
    console.log('4. Emails');
    console.log('5. Search');
    console.log('6. Web Interface');
    console.log('7. Run All Tests');
    console.log('8. Exit');
    
    const choice = await askQuestion('\nSelect a test (1-8): ');
    
    switch (choice) {
      case '1':
        await testHealthCheck();
        break;
      case '2':
        await testStatsEndpoint();
        break;
      case '3':
        await testAccountsEndpoint();
        break;
      case '4':
        await testEmailsEndpoint();
        break;
      case '5':
        await testSearchEndpoint();
        break;
      case '6':
        await testWebInterface();
        break;
      case '7':
        await runAllTests();
        break;
      case '8':
        console.log('Goodbye!');
        rl.close();
        return;
      default:
        console.log('Invalid choice. Please select 1-8.');
    }
    
    await askQuestion('\nPress Enter to continue...');
  }
}

// Main execution
async function main() {
  console.log('ReachInbox Onebox Test Suite');
  console.log('================================\n');
  
  const mode = await askQuestion('Choose test mode (1: Run all tests, 2: Interactive): ');
  
  if (mode === '1') {
    await runAllTests();
  } else if (mode === '2') {
    await interactiveTest();
  } else {
    console.log('Invalid choice. Exiting.');
  }
  
  rl.close();
}

// Handle process termination
process.on('SIGINT', () => {
  console.log('\nTest interrupted. Goodbye!');
  rl.close();
  process.exit(0);
});

// Run the tests
main().catch(console.error);
