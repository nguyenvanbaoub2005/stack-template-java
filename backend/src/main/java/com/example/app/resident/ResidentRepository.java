package com.example.app.resident;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResidentRepository extends JpaRepository<Resident, Long> {

  List<Resident> findAllByOrderByNameAscIdAsc();
}
