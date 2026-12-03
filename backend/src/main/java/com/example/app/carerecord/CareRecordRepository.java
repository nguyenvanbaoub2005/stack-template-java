package com.example.app.carerecord;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface CareRecordRepository
    extends JpaRepository<CareRecord, Long>, JpaSpecificationExecutor<CareRecord> {}
