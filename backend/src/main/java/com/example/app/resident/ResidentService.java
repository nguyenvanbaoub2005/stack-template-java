package com.example.app.resident;

import com.example.app.common.Limits;
import com.example.app.common.PageResponse;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResidentService {

  private final ResidentRepository residents;

  public ResidentService(ResidentRepository residents) {
    this.residents = residents;
  }

  @Transactional(readOnly = true)
  public PageResponse<ResidentResponse> list(int page) {
    var pageable =
        PageRequest.of(Math.max(page, 0), Limits.PAGE_SIZE, Sort.by("name").and(Sort.by("id")));
    return PageResponse.from(residents.findAll(pageable), ResidentResponse::from);
  }

  @Transactional(readOnly = true)
  public List<ResidentOption> all() {
    return residents.findAllByOrderByNameAscIdAsc().stream().map(ResidentOption::from).toList();
  }

  @Transactional
  public ResidentResponse create(ResidentRequest request, Long userId) {
    Resident saved =
        residents.save(
            new Resident(
                request.name(),
                blankToNull(request.room()),
                request.careLevel(),
                blankToNull(request.notes()),
                userId));
    return ResidentResponse.from(saved);
  }

  private static String blankToNull(String s) {
    return s == null || s.isBlank() ? null : s;
  }
}
