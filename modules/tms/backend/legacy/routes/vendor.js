const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { validationMiddleware, sanitizeData } = require('../utils/validation');
const uploadsManager = require('../utils/uploadsManager');

// Configure multer for file uploads using external directory
const { createUploadMiddleware } = require('../utils/uploadMiddleware');

// Configure multer using shared middleware
const upload = createUploadMiddleware('vendors');

// This file defines API routes for managing comprehensive vendor data in the Transport Management System.
// It supports all 15 fields from the Vendor Master form including file uploads for documents.

module.exports = (pool) => {
  // Helper function to add file URLs to vendor data
  const addFileUrls = (vendor) => {
    const baseUrl = '/api/tms/vendors/files/'; // SUITE CHANGE: was 'http://localhost:3004/api/vendors/files/' (localhost links in production)

    const getUrl = (filePath) => {
      if (!filePath) return null;
      if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
        return filePath;
      }
      const filename = filePath.includes('/') || filePath.includes('\\')
        ? filePath.split(/[\\/]/).pop()
        : filePath;
      return baseUrl + filename;
    };

    // Map database column names to URL field names
    if (vendor.VendorPhoto) vendor.vendor_photo_url = getUrl(vendor.VendorPhoto);
    if (vendor.VendorAadharDoc) vendor.vendor_aadhar_doc_url = getUrl(vendor.VendorAadharDoc);
    if (vendor.VendorPANDoc) vendor.vendor_pan_doc_url = getUrl(vendor.VendorPANDoc);
    if (vendor.VendorCompanyUdhyamDoc) vendor.vendor_company_udhyam_doc_url = getUrl(vendor.VendorCompanyUdhyamDoc);
    if (vendor.VendorCompanyPANDoc) vendor.vendor_company_pan_doc_url = getUrl(vendor.VendorCompanyPANDoc);
    if (vendor.VendorCompanyGSTDoc) vendor.vendor_company_gst_doc_url = getUrl(vendor.VendorCompanyGSTDoc);
    if (vendor.CompanyLegalDocs) vendor.company_legal_docs_url = getUrl(vendor.CompanyLegalDocs);
    if (vendor.BankChequeUpload) vendor.bank_cheque_upload_url = getUrl(vendor.BankChequeUpload);

    return vendor;
  };

  // Search vendors by multiple criteria
  // This route allows searching vendors by various fields with flexible matching
  router.get('/search', async (req, res) => {
    try {
      const {
        vendor_name,
        vendor_mobile_no,
        vendor_code,
        vendor_address,
        vendor_company_name,
        vendor_company_gst,
        type_of_company,
        project_id,
        customer_id,
        status,
        limit = 50,
        offset = 0
      } = req.query;

      // Build dynamic WHERE clause
      const whereConditions = [];
      const queryParams = [];

      if (vendor_name) {
        whereConditions.push('v.VendorName LIKE ?');
        queryParams.push(`%${vendor_name}%`);
      }

      if (vendor_mobile_no) {
        whereConditions.push('v.VendorMobileNo LIKE ?');
        queryParams.push(`%${vendor_mobile_no}%`);
      }

      if (vendor_code) {
        whereConditions.push('v.VendorCode LIKE ?');
        queryParams.push(`%${vendor_code}%`);
      }

      if (vendor_address) {
        whereConditions.push('(v.VendorAddress LIKE ? OR v.HouseFlatNo LIKE ? OR v.StreetLocality LIKE ? OR v.City LIKE ? OR v.State LIKE ?)');
        const addressParam = `%${vendor_address}%`;
        queryParams.push(addressParam, addressParam, addressParam, addressParam, addressParam);
      }

      if (vendor_company_name) {
        whereConditions.push('v.CompanyName LIKE ?');
        queryParams.push(`%${vendor_company_name}%`);
      }

      if (vendor_company_gst) {
        whereConditions.push('v.CompanyGST LIKE ?');
        queryParams.push(`%${vendor_company_gst}%`);
      }

      if (type_of_company) {
        whereConditions.push('v.TypeOfCompany = ?');
        queryParams.push(type_of_company);
      }

      if (project_id) {
        whereConditions.push('v.project_id = ?');
        queryParams.push(project_id);
      }

      if (customer_id) {
        whereConditions.push('v.customer_id = ?');
        queryParams.push(customer_id);
      }

      if (status) {
        whereConditions.push('v.Status = ?');
        queryParams.push(status);
      }

      // Build the query
      let query = `
        SELECT v.*, p.ProjectName as project_name, p.ProjectCode as project_code, c.Name as customer_name
        FROM vendor v
        LEFT JOIN Project p ON v.project_id = p.ProjectID
        LEFT JOIN Customer c ON v.customer_id = c.CustomerID
      `;

      if (whereConditions.length > 0) {
        query += ' WHERE ' + whereConditions.join(' AND ');
      }

      query += ' ORDER BY v.VendorID DESC LIMIT ? OFFSET ?';
      queryParams.push(parseInt(limit), parseInt(offset));

      const [rows] = await pool.query(query, queryParams);

      // Add file URLs to each vendor
      const vendorsWithFileUrls = rows.map(vendor => addFileUrls(vendor));

      // Get total count for pagination
      let countQuery = 'SELECT COUNT(*) as total FROM vendor v';
      if (whereConditions.length > 0) {
        countQuery += ' WHERE ' + whereConditions.join(' AND ');
      }

      const [countResult] = await pool.query(countQuery, queryParams.slice(0, -2)); // Remove limit and offset
      const totalCount = countResult[0].total;

      res.json({
        success: true,
        data: vendorsWithFileUrls,
        pagination: {
          total: totalCount,
          limit: parseInt(limit),
          offset: parseInt(offset),
          hasMore: (parseInt(offset) + parseInt(limit)) < totalCount
        },
        searchCriteria: {
          vendor_name,
          vendor_mobile_no,
          vendor_code,
          vendor_address,
          vendor_company_name,
          vendor_company_gst,
          type_of_company,
          project_id,
          customer_id,
          status
        }
      });
    } catch (error) {
      console.error('Error searching vendors:', error);
      res.status(500).json({
        error: 'Internal server error',
        details: error.message
      });
    }
  });

  // Get all vendors with complete information and optional date filtering
  // This route retrieves all vendor records using the comprehensive vendor table
  // Supports date filtering via fromDate and toDate query parameters.
  router.get('/', async (req, res) => {
    try {
      const { fromDate, toDate } = req.query;

      // Build date filter conditions
      let dateFilter = '';
      let dateParams = [];

      if (fromDate && toDate) {
        dateFilter = 'WHERE DATE(v.CreatedAt) BETWEEN ? AND ?';
        dateParams = [fromDate, toDate];
        console.log('🗓️ Backend: Applying vendor CreatedAt date filter from', fromDate, 'to', toDate);
      } else if (fromDate) {
        dateFilter = 'WHERE DATE(v.CreatedAt) >= ?';
        dateParams = [fromDate];
        console.log('🗓️ Backend: Applying vendor CreatedAt date filter from', fromDate);
      } else if (toDate) {
        dateFilter = 'WHERE DATE(v.CreatedAt) <= ?';
        dateParams = [toDate];
        console.log('🗓️ Backend: Applying vendor CreatedAt date filter to', toDate);
      }

      const query = `
        SELECT v.*, p.ProjectName as project_name, p.ProjectCode as project_code, c.Name as customer_name
        FROM vendor v
        LEFT JOIN Project p ON v.project_id = p.ProjectID
        LEFT JOIN Customer c ON v.customer_id = c.CustomerID
        ${dateFilter}
        ORDER BY v.VendorID DESC
      `;

      const [rows] = await pool.query(query, dateParams);
      console.log('🔍 Backend: Found', rows.length, 'vendors with date filter');

      // Add file URLs to each vendor
      const vendorsWithFileUrls = rows.map(vendor => addFileUrls(vendor));

      res.json(vendorsWithFileUrls);
    } catch (error) {
      console.error('Error fetching vendors:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get a single vendor by ID with complete information
  // This route retrieves a specific vendor record with all related data
  router.get('/:id', async (req, res) => {
    const { id } = req.params;
    try {
      const [rows] = await pool.query('SELECT * FROM vendor WHERE VendorID = ?', [id]);
      if (rows.length === 0) {
        return res.status(404).json({ error: 'Vendor not found' });
      }

      // Add file URLs to the vendor data
      const vendorWithFileUrls = addFileUrls(rows[0]);

      res.json(vendorWithFileUrls);
    } catch (error) {
      console.error('Error fetching vendor:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Create a new comprehensive vendor record
  // This route creates a new vendor with all 15 Vendor Master form fields and file uploads
  router.post('/', (req, res, next) => {
    // Only use multer for multipart/form-data
    if (req.get('Content-Type')?.includes('multipart/form-data')) {
      return upload.fields([
        { name: 'vendor_photo', maxCount: 1 },
        { name: 'vendor_aadhar_doc', maxCount: 1 },
        { name: 'vendor_pan_doc', maxCount: 1 },
        { name: 'vendor_company_udhyam_doc', maxCount: 1 },
        { name: 'vendor_company_pan_doc', maxCount: 1 },
        { name: 'vendor_company_gst_doc', maxCount: 1 },
        { name: 'company_legal_docs', maxCount: 1 },
        { name: 'bank_cheque_upload', maxCount: 1 }
      ])(req, res, next);
    }
    next();
  }, (req, res, next) => {
    // Handle multer errors with user-friendly messages
    if (req.fileValidationError) {
      return res.status(400).json({
        success: false,
        message: 'File Upload Error',
        error: req.fileValidationError,
        details: 'Please check that your file is in a supported format (Images: JPG, PNG, GIF, WEBP | Documents: PDF, DOC, DOCX, XLS, XLSX, TXT, CSV) and under 10MB in size.'
      });
    }
    next();
  }, (error, req, res, next) => {
    // Handle other multer errors (file size, etc.)
    if (error) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'File Too Large',
          error: 'The uploaded file exceeds the maximum size limit of 20MB.',
          details: 'Please compress your file or choose a smaller file and try again.'
        });
      } else if (error.message && error.message.includes('File type not supported')) {
        return res.status(400).json({
          success: false,
          message: 'Unsupported File Type',
          error: error.message,
          details: 'Please upload files in these formats: Images (JPG, PNG, GIF, WEBP), Documents (PDF, DOC, DOCX, XLS, XLSX, TXT, CSV).'
        });
      } else {
        return res.status(400).json({
          success: false,
          message: 'File Upload Error',
          error: error.message || 'Unknown file upload error',
          details: 'Please check your file and try again.'
        });
      }
    }
    next();
  }, async (req, res) => {
    try {
      let vendor;
      if (req.get('Content-Type')?.includes('application/json')) {
        vendor = req.body;
      } else {
        vendor = JSON.parse(req.body.vendorData || '{}');
      }
      const files = req.files || {};

      // Enhanced validation using validation utility
      const validation = require('../utils/validation').validateModule(vendor, 'vendor', ['vendor_mobile_no']);

      if (!validation.isValid) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: validation.errors,
          details: 'Please check the highlighted fields and correct the errors'
        });
      }

      // Validate required fields
      if (!vendor.vendor_name || !vendor.vendor_mobile_no) {
        return res.status(400).json({
          error: 'Vendor name and mobile number are required fields'
        });
      }

      // Sanitize data before processing
      const sanitizedVendor = sanitizeData(vendor, 'vendor');

      // Generate VendorCode automatically if not provided
      let vendorCode = vendor.vendor_code;
      if (!vendorCode || vendorCode.trim() === '') {
        // Find the highest existing vendor code number to avoid conflicts
        const [maxCodeResult] = await pool.query(`
          SELECT VendorCode FROM vendor
          WHERE VendorCode REGEXP '^VEND[0-9]+$'
          ORDER BY CAST(SUBSTRING(VendorCode, 5) AS UNSIGNED) DESC
          LIMIT 1
        `);

        let nextNumber = 1;
        if (maxCodeResult.length > 0) {
          const maxCode = maxCodeResult[0].VendorCode;
          const currentNumber = parseInt(maxCode.substring(4));
          nextNumber = currentNumber + 1;
        }

        vendorCode = `VEND${String(nextNumber).padStart(3, '0')}`;

        // Double-check that this code doesn't exist (safety check)
        const [existingCheck] = await pool.query(
          'SELECT VendorID FROM vendor WHERE VendorCode = ?',
          [vendorCode]
        );

        // If somehow it still exists, keep incrementing until we find a free one
        while (existingCheck.length > 0) {
          nextNumber++;
          vendorCode = `VEND${String(nextNumber).padStart(3, '0')}`;
          const [recheckResult] = await pool.query(
            'SELECT VendorID FROM vendor WHERE VendorCode = ?',
            [vendorCode]
          );
          if (recheckResult.length === 0) break;
        }
      } else {
        // If vendor code is provided, check if it already exists
        const [existingVendor] = await pool.query(
          'SELECT VendorID FROM vendor WHERE VendorCode = ?',
          [vendorCode]
        );

        if (existingVendor.length > 0) {
          return res.status(400).json({ error: 'Vendor code already exists' });
        }
      }

      // Handle file paths - Check both multer files and direct URLs in vendor object
      const fileFieldsMapped = {
        'vendor_photo': 'VendorPhoto',
        'vendor_aadhar_doc': 'VendorAadharDoc',
        'vendor_pan_doc': 'VendorPANDoc',
        'vendor_company_udhyam_doc': 'VendorCompanyUdhyamDoc',
        'vendor_company_pan_doc': 'VendorCompanyPAN',
        'vendor_company_gst_doc': 'VendorCompanyGSTDoc',
        'company_legal_docs': 'CompanyLegalDocs',
        'bank_cheque_upload': 'BankChequeUpload'
      };

      const filePaths = {};
      Object.keys(fileFieldsMapped).forEach(fieldname => {
        if (files[fieldname] && files[fieldname][0]) {
          filePaths[fieldname] = files[fieldname][0].path;
        } else if (vendor[fieldname] && (vendor[fieldname].startsWith('http') || vendor[fieldname].includes('/uploads/'))) {
          filePaths[fieldname] = vendor[fieldname];
        } else {
          filePaths[fieldname] = null;
        }
      });

      // Build comprehensive INSERT query for existing vendor table
      const insertQuery = `
        INSERT INTO vendor (
          VendorName, VendorCode, VendorMobileNo, VendorAddress,
          HouseFlatNo, StreetLocality, City, State, PinCode, Country,
          VendorAlternateNo, VendorAadhar, VendorPAN, CompanyName, VendorCompanyUdhyam,
          VendorCompanyPAN, CompanyGST, TypeOfCompany,
          StartDateOfCompany, AddressOfCompany, BankDetails,
          AccountHolderName, AccountNumber, IFSCCode, BankName, BranchName, BranchAddress, BankCity, BankState,
          VendorPhoto, VendorAadharDoc, VendorPANDoc,
          VendorCompanyUdhyamDoc, VendorCompanyPANDoc,
          VendorCompanyGSTDoc, CompanyLegalDocs, BankChequeUpload,
          Status, project_id, customer_id
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
        )`;

      const values = [
        sanitizedVendor.vendor_name,
        vendorCode,
        sanitizedVendor.vendor_mobile_no,
        sanitizedVendor.vendor_address,
        sanitizedVendor.house_flat_no || null,
        sanitizedVendor.street_locality || null,
        sanitizedVendor.city || null,
        sanitizedVendor.state || null,
        sanitizedVendor.pin_code || null,
        sanitizedVendor.country || 'India',
        sanitizedVendor.vendor_alternate_no || null,
        sanitizedVendor.vendor_aadhar || null,
        sanitizedVendor.vendor_pan || null,
        sanitizedVendor.vendor_company_name || null,
        sanitizedVendor.vendor_company_udhyam || null,
        sanitizedVendor.vendor_company_pan || null,
        sanitizedVendor.vendor_company_gst || null,
        sanitizedVendor.type_of_company || 'Proprietorship',
        sanitizedVendor.start_date_of_company || null,
        sanitizedVendor.address_of_company || null,
        sanitizedVendor.bank_details || null,
        sanitizedVendor.account_holder_name || null,
        sanitizedVendor.account_number || null,
        sanitizedVendor.ifsc_code || null,
        sanitizedVendor.bank_name || null,
        sanitizedVendor.branch_name || null,
        sanitizedVendor.branch_address || null,
        sanitizedVendor.bank_city || null,
        sanitizedVendor.bank_state || null,
        filePaths.vendor_photo || null,
        filePaths.vendor_aadhar_doc || null,
        filePaths.vendor_pan_doc || null,
        filePaths.vendor_company_udhyam_doc || null,
        filePaths.vendor_company_pan_doc || null,
        filePaths.vendor_company_gst_doc || null,
        filePaths.company_legal_docs || null,
        filePaths.bank_cheque_upload || null,
        'active',
        sanitizedVendor.project_id || null,
        sanitizedVendor.customer_id || null
      ];



      const [result] = await pool.query(insertQuery, values);

      // Fetch the created vendor with all information
      const [newVendor] = await pool.query(
        'SELECT * FROM vendor WHERE VendorID = ?',
        [result.insertId]
      );

      res.status(201).json(newVendor[0]);
    } catch (error) {
      console.error('Error creating vendor:', error);
      res.status(500).json({ error: 'Internal server error', details: error.message });
    }
  });

  // Update a comprehensive vendor record
  // This route updates an existing vendor with all Vendor Master form fields and file uploads
  router.put('/:id', (req, res, next) => {
    // Only use multer for multipart/form-data
    if (req.get('Content-Type')?.includes('multipart/form-data')) {
      return upload.fields([
        { name: 'vendor_photo', maxCount: 1 },
        { name: 'vendor_aadhar_doc', maxCount: 1 },
        { name: 'vendor_pan_doc', maxCount: 1 },
        { name: 'vendor_company_udhyam_doc', maxCount: 1 },
        { name: 'vendor_company_pan_doc', maxCount: 1 },
        { name: 'vendor_company_gst_doc', maxCount: 1 },
        { name: 'company_legal_docs', maxCount: 1 },
        { name: 'bank_cheque_upload', maxCount: 1 }
      ])(req, res, next);
    }
    next();
  }, (req, res, next) => {
    // Handle multer errors with user-friendly messages
    if (req.fileValidationError) {
      return res.status(400).json({
        success: false,
        message: 'File Upload Error',
        error: req.fileValidationError,
        details: 'Please check that your file is in a supported format (Images: JPG, PNG, GIF, WEBP | Documents: PDF, DOC, DOCX, XLS, XLSX, TXT, CSV) and under 10MB in size.'
      });
    }
    next();
  }, (error, req, res, next) => {
    // Handle other multer errors (file size, etc.)
    if (error) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'File Too Large',
          error: 'The uploaded file exceeds the maximum size limit of 20MB.',
          details: 'Please compress your file or choose a smaller file and try again.'
        });
      } else if (error.message && error.message.includes('File type not supported')) {
        return res.status(400).json({
          success: false,
          message: 'Unsupported File Type',
          error: error.message,
          details: 'Please upload files in these formats: Images (JPG, PNG, GIF, WEBP), Documents (PDF, DOC, DOCX, XLS, XLSX, TXT, CSV).'
        });
      } else {
        return res.status(400).json({
          success: false,
          message: 'File Upload Error',
          error: error.message || 'Unknown file upload error',
          details: 'Please check your file and try again.'
        });
      }
    }
    next();
  }, async (req, res) => {
    const { id } = req.params;

    console.log('🔧 Vendor UPDATE request for ID:', id);

    try {
      let vendor;
      if (req.get('Content-Type')?.includes('application/json')) {
        vendor = req.body;
      } else {
        vendor = JSON.parse(req.body.vendorData || '{}');
      }
      const files = req.files || {};

      // Apply same logic as customer route - handle array values and date formatting
      const processedVendor = {};
      Object.keys(vendor).forEach(key => {
        let value = vendor[key];

        // If value is an array, take the last value (most recent)
        if (Array.isArray(value)) {
          value = value[value.length - 1];
        }

        // Convert datetime strings to date format for MySQL DATE columns
        if (key.includes('Date') || key.includes('date')) {
          if (value && typeof value === 'string' && value.includes('T')) {
            processedVendor[key] = value.split('T')[0]; // Extract date part only
          } else {
            processedVendor[key] = value || null;
          }
        } else {
          processedVendor[key] = value;
        }
      });

      vendor = processedVendor;



      // Validate required fields
      if (!vendor.vendor_name || !vendor.vendor_mobile_no) {
        return res.status(400).json({
          error: 'Vendor name and mobile number are required fields'
        });
      }

      // Check if vendor exists
      const [existingVendor] = await pool.query('SELECT * FROM vendor WHERE VendorID = ?', [id]);
      if (existingVendor.length === 0) {
        return res.status(404).json({ error: 'Vendor not found' });
      }

      // Handle file paths - keep existing files if new ones aren't provided
      const fileFields = [
        'vendor_photo', 'vendor_aadhar_doc', 'vendor_pan_doc',
        'vendor_company_udhyam_doc', 'vendor_company_pan_doc',
        'vendor_company_gst_doc', 'company_legal_docs', 'bank_cheque_upload'
      ];

      const filePaths = {};
      fileFields.forEach(fieldname => {
        if (files[fieldname] && files[fieldname][0]) {
          // New file uploaded - delete old file if exists
          const oldFieldName = fieldname === 'vendor_photo' ? 'VendorPhoto' :
            fieldname === 'vendor_aadhar_doc' ? 'VendorAadharDoc' :
              fieldname === 'vendor_pan_doc' ? 'VendorPANDoc' :
                fieldname === 'vendor_company_udhyam_doc' ? 'VendorCompanyUdhyamDoc' :
                  fieldname === 'vendor_company_pan_doc' ? 'VendorCompanyPANDoc' :
                    fieldname === 'vendor_company_gst_doc' ? 'VendorCompanyGSTDoc' :
                      fieldname === 'company_legal_docs' ? 'CompanyLegalDocs' :
                        fieldname === 'bank_cheque_upload' ? 'BankChequeUpload' : fieldname;

          const oldPath = existingVendor[0][oldFieldName];
          if (oldPath && !oldPath.startsWith('http') && fs.existsSync(oldPath)) {
            fs.unlinkSync(oldPath);
          }
          filePaths[fieldname] = files[fieldname][0].path;
        } else if (vendor[fieldname] && (vendor[fieldname].startsWith('http') || vendor[fieldname].includes('/uploads/'))) {
          // New file URL provided (e.g. from Azure)
          const oldFieldName = fieldname === 'vendor_photo' ? 'VendorPhoto' :
            fieldname === 'vendor_aadhar_doc' ? 'VendorAadharDoc' :
              fieldname === 'vendor_pan_doc' ? 'VendorPANDoc' :
                fieldname === 'vendor_company_udhyam_doc' ? 'VendorCompanyUdhyamDoc' :
                  fieldname === 'vendor_company_pan_doc' ? 'VendorCompanyPANDoc' :
                    fieldname === 'vendor_company_gst_doc' ? 'VendorCompanyGSTDoc' :
                      fieldname === 'company_legal_docs' ? 'CompanyLegalDocs' :
                        fieldname === 'bank_cheque_upload' ? 'BankChequeUpload' : fieldname;

          const oldPath = existingVendor[0][oldFieldName];
          if (oldPath && !oldPath.startsWith('http') && fs.existsSync(oldPath)) {
            fs.unlinkSync(oldPath);
          }
          filePaths[fieldname] = vendor[fieldname];
        } else {
          // No new file - keep existing file path
          const oldFieldName = fieldname === 'vendor_photo' ? 'VendorPhoto' :
            fieldname === 'vendor_aadhar_doc' ? 'VendorAadharDoc' :
              fieldname === 'vendor_pan_doc' ? 'VendorPANDoc' :
                fieldname === 'vendor_company_udhyam_doc' ? 'VendorCompanyUdhyamDoc' :
                  fieldname === 'vendor_company_pan_doc' ? 'VendorCompanyPANDoc' :
                    fieldname === 'vendor_company_gst_doc' ? 'VendorCompanyGSTDoc' :
                      fieldname === 'company_legal_docs' ? 'CompanyLegalDocs' :
                        fieldname === 'bank_cheque_upload' ? 'BankChequeUpload' : fieldname;

          filePaths[fieldname] = existingVendor[0][oldFieldName] || null;
        }
      });

      // Build comprehensive UPDATE query for existing vendor table
      const updateQuery = `
        UPDATE vendor SET
          VendorName = ?, VendorMobileNo = ?, VendorAddress = ?,
          HouseFlatNo = ?, StreetLocality = ?, City = ?, State = ?, PinCode = ?, Country = ?,
          VendorAlternateNo = ?, VendorAadhar = ?, VendorPAN = ?,
          CompanyName = ?, VendorCompanyUdhyam = ?, VendorCompanyPAN = ?,
          CompanyGST = ?, TypeOfCompany = ?, StartDateOfCompany = ?,
          AddressOfCompany = ?, BankDetails = ?,
          AccountHolderName = ?, AccountNumber = ?, IFSCCode = ?, BankName = ?,
          BranchName = ?, BranchAddress = ?, BankCity = ?, BankState = ?,
          VendorPhoto = ?, VendorAadharDoc = ?, VendorPANDoc = ?,
          VendorCompanyUdhyamDoc = ?, VendorCompanyPANDoc = ?,
          VendorCompanyGSTDoc = ?, CompanyLegalDocs = ?, BankChequeUpload = ?,
          project_id = ?, customer_id = ?, UpdatedAt = CURRENT_TIMESTAMP
        WHERE VendorID = ?`;

      const values = [
        vendor.vendor_name,
        vendor.vendor_mobile_no,
        vendor.vendor_address,
        vendor.house_flat_no || null,
        vendor.street_locality || null,
        vendor.city || null,
        vendor.state || null,
        vendor.pin_code || null,
        vendor.country || 'India',
        vendor.vendor_alternate_no || null,
        vendor.vendor_aadhar || null,
        vendor.vendor_pan || null,
        vendor.vendor_company_name || null,
        vendor.vendor_company_udhyam || null,
        vendor.vendor_company_pan || null,
        vendor.vendor_company_gst || null,
        vendor.type_of_company || 'Proprietorship',
        vendor.start_date_of_company || null,
        vendor.address_of_company || null,
        vendor.bank_details || null,
        vendor.account_holder_name || null,
        vendor.account_number || null,
        vendor.ifsc_code || null,
        vendor.bank_name || null,
        vendor.branch_name || null,
        vendor.branch_address || null,
        vendor.bank_city || null,
        vendor.bank_state || null,
        filePaths.vendor_photo,
        filePaths.vendor_aadhar_doc,
        filePaths.vendor_pan_doc,
        filePaths.vendor_company_udhyam_doc,
        filePaths.vendor_company_pan_doc,
        filePaths.vendor_company_gst_doc,
        filePaths.company_legal_docs,
        filePaths.bank_cheque_upload,
        vendor.project_id || null,
        vendor.customer_id || null,
        id
      ];

      const [result] = await pool.query(updateQuery, values);
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Vendor not found' });
      }

      // Fetch the updated vendor with all information
      const [updatedVendor] = await pool.query(
        'SELECT * FROM vendor WHERE VendorID = ?',
        [id]
      );

      res.json(updatedVendor[0]);
    } catch (error) {
      console.error('Error updating vendor:', error);
      res.status(500).json({ error: 'Internal server error', details: error.message });
    }
  });

  // Bulk delete vendors and their associated files
  // This route deletes multiple vendor records and cleans up associated uploaded files
  router.delete('/bulk', async (req, res) => {
    const { ids } = req.body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Please provide an array of vendor IDs to delete' });
    }

    try {
      console.log(`🗑️ Bulk delete vendors - IDs: ${ids.join(', ')}`);

      // Get vendor data to delete associated files
      const placeholders = ids.map(() => '?').join(',');
      const [vendors] = await pool.query(`SELECT * FROM vendor WHERE VendorID IN (${placeholders})`, ids);

      // Delete associated files for all vendors
      const fileFields = [
        'vendor_photo', 'vendor_aadhar_doc', 'vendor_pan_doc',
        'vendor_company_udhyam_doc', 'vendor_company_pan_doc',
        'vendor_company_gst_doc', 'company_legal_docs', 'bank_cheque_upload'
      ];

      vendors.forEach(vendor => {
        fileFields.forEach(field => {
          if (vendor[field] && fs.existsSync(vendor[field])) {
            try {
              fs.unlinkSync(vendor[field]);
              console.log(`✅ Deleted file: ${vendor[field]}`);
            } catch (err) {
              console.error(`❌ Error deleting file ${vendor[field]}:`, err);
            }
          }
        });
      });

      // Delete the vendor records
      const [result] = await pool.query(`DELETE FROM vendor WHERE VendorID IN (${placeholders})`, ids);

      const deletedCount = result.affectedRows;
      const notFoundCount = ids.length - deletedCount;

      console.log(`✅ Bulk delete completed - Deleted: ${deletedCount}, Not found: ${notFoundCount}`);

      res.json({
        message: `Successfully deleted ${deletedCount} vendor(s) and their associated files`,
        deletedCount,
        notFoundCount,
        totalRequested: ids.length
      });
    } catch (error) {
      console.error('❌ Error bulk deleting vendors:', error);
      res.status(500).json({ error: 'Internal server error', details: error.message });
    }
  });

  // Delete a vendor and its associated files
  // This route deletes a vendor record and cleans up associated uploaded files
  router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    try {
      // Get vendor data to delete associated files
      const [vendor] = await pool.query('SELECT * FROM vendor WHERE VendorID = ?', [id]);
      if (vendor.length === 0) {
        return res.status(404).json({ error: 'Vendor not found' });
      }

      // Delete associated files
      const fileFields = [
        'vendor_photo', 'vendor_aadhar_doc', 'vendor_pan_doc',
        'vendor_company_udhyam_doc', 'vendor_company_pan_doc',
        'vendor_company_gst_doc', 'company_legal_docs', 'bank_cheque_upload'
      ];

      fileFields.forEach(field => {
        if (vendor[0][field] && fs.existsSync(vendor[0][field])) {
          try {
            fs.unlinkSync(vendor[0][field]);
          } catch (err) {
            console.error(`Error deleting file ${vendor[0][field]}:`, err);
          }
        }
      });

      // Delete the vendor record
      const [result] = await pool.query('DELETE FROM vendor WHERE VendorID = ?', [id]);
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Vendor not found' });
      }

      res.json({ message: 'Vendor and associated files deleted successfully' });
    } catch (error) {
      console.error('Error deleting vendor:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Serve vendor files from external directory
  router.get('/files/:filename', (req, res) => {
    const filename = req.params.filename;

    // Handle both old format (just filename) and new format (vendors/filename)
    let relativePath = filename;
    if (!filename.includes('/')) {
      relativePath = `vendors/${filename}`;
    }

    const filePath = uploadsManager.getFullPath(relativePath);
    console.log('📁 VENDOR FILE REQUEST - Filename:', filename);
    console.log('📁 VENDOR FILE REQUEST - Relative path:', relativePath);
    console.log('📁 VENDOR FILE REQUEST - Full path:', filePath);

    // Check if file exists
    if (!uploadsManager.fileExists(relativePath)) {
      console.log('❌ VENDOR FILE NOT FOUND:', filePath);
      return res.status(404).json({ error: 'File not found' });
    }

    // Set appropriate headers for inline viewing
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    // Send the file
    res.sendFile(filePath, (err) => {
      if (err) {
        console.error('❌ Error serving vendor file:', err);
        res.status(500).json({ error: 'Error serving file' });
      } else {
        console.log('✅ VENDOR FILE SERVED:', filename);
      }
    });
  });

  // Delete specific file from vendor
  router.delete('/:id/files/:fieldName', async (req, res) => {
    try {
      const { id, fieldName } = req.params;

      console.log(`🗑️ Deleting vendor file - ID: ${id}, Field: ${fieldName}`);

      // Get current vendor data to find the file path
      const [vendors] = await pool.query('SELECT * FROM vendor WHERE VendorID = ?', [id]);

      if (vendors.length === 0) {
        return res.status(404).json({ error: 'Vendor not found' });
      }

      const vendor = vendors[0];
      const fileName = vendor[fieldName];

      if (!fileName) {
        return res.status(404).json({ error: 'File not found in database' });
      }

      // Delete file from filesystem using uploadsManager
      // Handle three formats:
      // 1. Just filename: "file.pdf"
      // 2. Relative path: "vendors/file.pdf"
      // 3. Full path (legacy): "d:/tms-uploads/vendors/file.pdf"
      let relativePath = fileName;

      // Check if it's a full path (contains base uploads directory)
      const baseDir = uploadsManager.getBaseUploadPath();
      if (fileName.includes(baseDir)) {
        // Extract relative path from full path
        relativePath = fileName.replace(baseDir, '').replace(/^[\/\\]+/, '');
        console.log('🗑️ VENDOR FILE DELETE - Detected full path, extracted relative:', relativePath);
      } else if (!fileName.includes('/') && !fileName.includes('\\')) {
        // Just filename, add entity prefix
        relativePath = `vendors/${fileName}`;
      }

      const filePath = uploadsManager.getFullPath(relativePath);
      console.log('🗑️ VENDOR FILE DELETE - Relative path:', relativePath);
      console.log('🗑️ VENDOR FILE DELETE - Full path:', filePath);

      if (uploadsManager.fileExists(relativePath)) {
        fs.unlinkSync(filePath);
        console.log(`✅ File deleted from filesystem: ${filePath}`);
      } else {
        console.warn(`⚠️ File not found in filesystem: ${filePath}`);
      }

      // Update database to remove file reference
      const updateQuery = `UPDATE vendor SET ${fieldName} = NULL WHERE VendorID = ?`;
      await pool.query(updateQuery, [id]);

      console.log(`✅ Vendor file deleted successfully - ID: ${id}, Field: ${fieldName}`);
      res.json({
        success: true,
        message: 'File deleted successfully',
        fieldName,
        fileName
      });

    } catch (error) {
      console.error('❌ Error deleting vendor file:', error);
      res.status(500).json({
        error: 'Failed to delete file',
        details: error.message
      });
    }
  });

  return router;
};