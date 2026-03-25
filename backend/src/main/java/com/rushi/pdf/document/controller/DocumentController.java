package com.rushi.pdf.document.controller;

import com.rushi.pdf.document.dto.CreateDocumentRequest;
import com.rushi.pdf.document.dto.DocumentResponse;
import com.rushi.pdf.document.dto.SaveDocumentStateRequest;
import com.rushi.pdf.document.service.DocumentService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/documents")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    @GetMapping
    public ResponseEntity<List<DocumentResponse>> getDocuments() {
        return ResponseEntity.ok(documentService.listMyDocuments());
    }

    @PostMapping
    public ResponseEntity<DocumentResponse> createDocument(@Valid @RequestBody CreateDocumentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(documentService.createDocument(request));
    }

    @PutMapping("/{documentId}/state")
    public ResponseEntity<DocumentResponse> saveState(
            @PathVariable UUID documentId,
            @Valid @RequestBody SaveDocumentStateRequest request
    ) {
        return ResponseEntity.ok(documentService.saveState(documentId, request));
    }
}
