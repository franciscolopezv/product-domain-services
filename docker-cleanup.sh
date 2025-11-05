#!/bin/bash

# Docker Cleanup Script
# This script helps clean up Docker resources to free up disk space

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_header() {
    echo -e "${BLUE}=== $1 ===${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

# Show current Docker disk usage
show_docker_usage() {
    print_header "Current Docker Disk Usage"
    docker system df
    echo ""
}

# Clean up stopped containers
cleanup_containers() {
    print_header "Cleaning up stopped containers"
    
    STOPPED_CONTAINERS=$(docker ps -aq --filter "status=exited")
    if [ -n "$STOPPED_CONTAINERS" ]; then
        docker rm $STOPPED_CONTAINERS
        print_success "Removed stopped containers"
    else
        print_success "No stopped containers to remove"
    fi
}

# Clean up dangling images
cleanup_dangling_images() {
    print_header "Cleaning up dangling images"
    
    DANGLING_IMAGES=$(docker images -f "dangling=true" -q)
    if [ -n "$DANGLING_IMAGES" ]; then
        docker rmi $DANGLING_IMAGES
        print_success "Removed dangling images"
    else
        print_success "No dangling images to remove"
    fi
}

# Clean up unused images
cleanup_unused_images() {
    print_header "Cleaning up unused images"
    
    docker image prune -f
    print_success "Removed unused images"
}

# Clean up unused volumes
cleanup_unused_volumes() {
    print_header "Cleaning up unused volumes"
    
    docker volume prune -f
    print_success "Removed unused volumes"
}

# Clean up unused networks
cleanup_unused_networks() {
    print_header "Cleaning up unused networks"
    
    docker network prune -f
    print_success "Removed unused networks"
}

# Full system cleanup (aggressive)
full_cleanup() {
    print_header "Performing full Docker system cleanup"
    print_warning "This will remove all unused containers, networks, images, and volumes"
    
    read -p "Are you sure you want to continue? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        docker system prune -a -f --volumes
        print_success "Full cleanup completed"
    else
        print_warning "Full cleanup cancelled"
    fi
}

# Show menu
show_menu() {
    echo ""
    print_header "Docker Cleanup Menu"
    echo "1. Show current Docker disk usage"
    echo "2. Remove stopped containers"
    echo "3. Remove dangling images"
    echo "4. Remove unused images"
    echo "5. Remove unused volumes"
    echo "6. Remove unused networks"
    echo "7. Quick cleanup (containers + dangling images)"
    echo "8. Full system cleanup (AGGRESSIVE - removes everything unused)"
    echo "9. Exit"
    echo ""
}

# Quick cleanup
quick_cleanup() {
    cleanup_containers
    cleanup_dangling_images
    cleanup_unused_networks
    print_success "Quick cleanup completed"
}

# Main script logic
if [ $# -eq 0 ]; then
    # Interactive mode
    show_docker_usage
    
    while true; do
        show_menu
        read -p "Choose an option (1-9): " choice
        case $choice in
            1) show_docker_usage ;;
            2) cleanup_containers ;;
            3) cleanup_dangling_images ;;
            4) cleanup_unused_images ;;
            5) cleanup_unused_volumes ;;
            6) cleanup_unused_networks ;;
            7) quick_cleanup ;;
            8) full_cleanup ;;
            9) echo "Goodbye!"; exit 0 ;;
            *) print_error "Invalid option. Please choose 1-9." ;;
        esac
        echo ""
        read -p "Press Enter to continue..."
    done
else
    # Command line mode
    case $1 in
        "usage") show_docker_usage ;;
        "containers") cleanup_containers ;;
        "images") cleanup_dangling_images ;;
        "unused-images") cleanup_unused_images ;;
        "volumes") cleanup_unused_volumes ;;
        "networks") cleanup_unused_networks ;;
        "quick") quick_cleanup ;;
        "full") full_cleanup ;;
        *) 
            echo "Usage: $0 [usage|containers|images|unused-images|volumes|networks|quick|full]"
            echo "Or run without arguments for interactive mode"
            exit 1
            ;;
    esac
fi