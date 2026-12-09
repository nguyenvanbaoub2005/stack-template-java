package com.example.app.resident;

import com.example.app.common.Limits;
import com.example.app.common.PageResponse;
import java.util.List;
import java.util.Optional;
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

  @Transactional
  public Optional<ResidentResponse> update(Long id, ResidentRequest request) {
    return residents
        .findById(id)
        .map(
            r -> {
              r.update(
                  request.name(),
                  blankToNull(request.room()),
                  request.careLevel(),
                  blankToNull(request.notes()));
              return ResidentResponse.from(residents.saveAndFlush(r));
            });
  }

  /** 削除できたら true。無ければ false。ケア記録は DB の ON DELETE CASCADE で一緒に消える。 */
  @Transactional
  public boolean delete(Long id) {
    if (!residents.existsById(id)) {
      return false;
    }
    residents.deleteById(id);
    return true;
  }

  private static String blankToNull(String s) {
    return s == null || s.isBlank() ? null : s;
  }
}
